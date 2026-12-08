import "server-only";
import { slugify } from "@sabicart/core";
import { getDb } from "@/server/db";
import { DEMO_KITS } from "./demo-kits";

/** Creates a ready-to-share demo store with sample products for the given email. Admin-only. */
export async function createDemoStore(input: {
  email: string;
  storeName: string;
  kit: string;
  templateId?: string;
}) {
  const kit = DEMO_KITS[input.kit];
  if (!kit) throw new Error("Pick a product set");
  const db = getDb();
  const email = input.email.trim().toLowerCase();
  const name = input.storeName.trim();
  if (name.length < 2) throw new Error("Add a store name");
  const user =
    (await db.user.findUnique({ where: { email } })) ??
    (await db.user.create({ data: { email, firstName: name.split(" ")[0] ?? "Seller" } }));
  const base = slugify(name) || "demo-store";
  let slug = base;
  for (let i = 2; await db.store.findUnique({ where: { slug } }); i++) slug = `${base}-${i}`;
  const prefix = (name.replace(/[^A-Za-z]/g, "").slice(0, 2) || "SC").toUpperCase();

  const store = await db.$transaction(async (tx) => {
    const s = await tx.store.create({
      data: {
        ownerId: user.id,
        name,
        slug,
        category: kit.category,
        templateId: input.templateId || kit.template,
        country: "NG",
        currency: "NGN",
        description: kit.desc,
        supportEmail: email,
        address: "Lagos, Nigeria",
        orderPrefix: prefix,
        members: { create: { userId: user.id, role: "OWNER" } },
        zones: {
          create: [
            { name: "Lagos Mainland", fee: 250000, position: 0 },
            { name: "Lekki / Island", fee: 400000, position: 1 },
            { name: "Other states", fee: 650000, position: 2 },
            { name: "Store pickup", fee: 0, isPickup: true, position: 3 },
          ],
        },
        hours: {
          create: Array.from({ length: 7 }, (_, weekday) => ({
            weekday,
            isOpen: weekday < 6,
            opensAt: "09:00",
            closesAt: "18:00",
          })),
        },
        paymentSetting: {
          create: {
            mode: "MANUAL",
            transferEnabled: true,
            manualBank: {
              bankName: "DEMO BANK · do not pay",
              accountNumber: "0000000000",
              accountName: `${name} (demo)`,
            },
          },
        },
        bioPage: { create: {} },
      },
    });
    const cats = [...new Set(kit.products.map((p) => p.c))];
    const catIds = new Map<string, string>();
    for (const [i, c] of cats.entries()) {
      const row = await tx.category.create({
        data: { storeId: s.id, name: c, slug: slugify(c), position: i },
      });
      catIds.set(c, row.id);
    }
    for (const [i, p] of kit.products.entries()) {
      await tx.product.create({
        data: {
          storeId: s.id,
          categoryId: catIds.get(p.c) ?? null,
          name: p.n,
          slug: slugify(p.n),
          summary: p.sum,
          facts: p.f,
          description: p.d,
          price: p.p * 100,
          compareAtPrice: p.was ? p.was * 100 : null,
          stock: 20,
          position: i,
          images: { create: p.img.map((url, k) => ({ provider: "CLOUDINARY", key: url, url, position: k })) },
          optionGroups: {
            create: (p.o ?? []).map(([g, vals], k) => ({
              name: g,
              position: k,
              values: { create: vals.map((v, j) => ({ value: v, position: j })) },
            })),
          },
        },
      });
    }
    return s;
  });
  return { slug: store.slug, id: store.id, owner: email };
}
