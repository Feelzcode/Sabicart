/**
 * Demo data: the Àṣà Atelier sample store. Safe to run more than once.
 * Usage: pnpm db:seed
 */
import { getDb } from "./index";

const db = getDb();

const PRODUCTS = [
  { slug: "ife-ankara-two-piece", name: "Ìfẹ́ Ankara Two-Piece", price: 55_000, stock: 5 },
  { slug: "amaka-wrap-midi-dress", name: "Amaka Wrap Midi Dress", price: 42_000, stock: 8 },
  { slug: "sade-off-shoulder-peplum", name: "Ṣadé Off-Shoulder Peplum", price: 28_000, stock: 3 },
  { slug: "obi-embroidered-senator", name: "Obi Embroidered Senator", price: 48_000, stock: 6 },
  { slug: "ayo-flow-bubu", name: "Ayo Flow Bubu", price: 38_000, stock: 10 },
  { slug: "ankara-leather-trim-tote", name: "Ankara Leather-Trim Tote", price: 22_000, stock: 2 },
];
const kobo = (naira: number) => naira * 100;

async function main() {
  const owner = await db.user.upsert({
    where: { email: "demo@sabicart.ng" },
    update: {},
    create: {
      email: "demo@sabicart.ng",
      firstName: "Tolu",
      lastName: "Adebayo",
      phone: "+2348012345678",
      phoneCountry: "NG",
    },
  });
  await db.subscription.upsert({
    where: { userId: owner.id },
    update: {},
    create: { userId: owner.id, plan: "GROWTH" },
  });

  const store = await db.store.upsert({
    where: { slug: "asa-atelier" },
    update: {},
    create: {
      ownerId: owner.id,
      name: "Àṣà Atelier",
      slug: "asa-atelier",
      category: "FASHION",
      templateId: "atelier",
      country: "NG",
      currency: "NGN",
      whatsapp: "+2348160486223",
      description: "Ankara and bespoke fashion, made to order in Lagos.",
      orderPrefix: "AS",
      nextOrderNumber: 1044,
      freeDeliveryMin: kobo(50_000),
      theme: { accent: "#13332B", font: "editorial", announcement: "Free delivery in Lagos over ₦50,000" },
      members: { create: { userId: owner.id, role: "OWNER" } },
      paymentSetting: { create: { mode: "MANUAL", whatsappOrders: true } },
      zones: {
        create: [
          { name: "Lagos Mainland", fee: kobo(2_500), position: 0 },
          { name: "Lekki / Island", fee: kobo(4_000), position: 1 },
          { name: "Abuja & interstate", fee: kobo(5_500), position: 2 },
          { name: "Store pickup", fee: 0, isPickup: true, position: 3 },
        ],
      },
      hours: {
        create: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
          weekday,
          isOpen: weekday !== 6,
          opensAt: weekday === 5 ? "10:00" : "09:00",
          closesAt: weekday === 4 ? "20:00" : weekday === 5 ? "18:00" : "19:00",
        })),
      },
      bioPage: {
        create: {
          about: "Bespoke Ankara and contemporary Nigerian fashion",
          announcement: "New Harmattan drop is live",
        },
      },
    },
  });

  for (const [i, p] of PRODUCTS.entries()) {
    await db.product.upsert({
      where: { storeId_slug: { storeId: store.id, slug: p.slug } },
      update: {},
      create: {
        storeId: store.id,
        slug: p.slug,
        name: p.name,
        price: kobo(p.price),
        stock: p.stock,
        position: i,
        optionGroups: {
          create: {
            name: "Size",
            values: { create: ["S", "M", "L", "XL"].map((value, position) => ({ value, position })) },
          },
        },
      },
    });
  }
  console.log(`Seeded ${store.name} (${store.slug}) with ${PRODUCTS.length} products.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
