import "server-only";
import { type CountryCode, readExtras, readQuestions, toMajor } from "@sabicart/core";
import { getDb } from "@/server/db";

export type ScProduct = {
  id: string;
  n: string;
  p: number;
  was: number | null;
  c: string;
  img: string[];
  sum: string;
  f: string[];
  d: string;
  /** Option groups. `a` is each value's extra cost (major units), only sent when some choice costs more. */
  o: { t: string; v: string[]; a?: number[] }[];
  /** Paid extras: [name, price]. */
  ex?: [string, number][];
  /** Questions: [label, type, required (1/0), hint]. */
  qs?: [string, "text" | "long" | "date", 0 | 1, string][];
  stock: number | null;
  isNew: boolean;
};

export type ScPayload = {
  store: {
    name: string;
    slug: string;
    desc: string;
    logo: string | null;
    wa: string | null;
    email: string | null;
    address: string | null;
    currency: string;
    locale: string;
    prefix: string;
    freeMin: number | null;
    zones: {
      n: string;
      fee: number;
      pickup: boolean;
      m: string;
      lo: number | null;
      hi: number | null;
      eta: string;
      areas: string[];
      addr: string | null;
    }[];
    bank: { bankName: string; accountNumber: string; accountName: string } | null;
    cardSoon: boolean;
    pay: { online: boolean; transfer: boolean; first: "ONLINE" | "TRANSFER"; own: boolean; protect: boolean };
    returns: string;
    delivery: string;
    pickup: boolean;
  };
  products: ScProduct[];
  cats: string[];
  base: string;
  open: string | null;
  /** Product to show in the /w/ quick-buy drawer over the store. */
  w?: string | null;
};

const RETURNS: Record<string, string> = {
  NO_RETURNS: "All sales final",
  EXCHANGE_7_DAYS: "Exchanges within 7 days",
  REFUND_7_DAYS: "Returns within 7 days",
};

function deliveryLine(names: string[]): string {
  if (!names.length) return "";
  if (names.length <= 2) return `Delivery to ${names.join(" and ")}`;
  return `Delivery to ${names.slice(0, 2).join(", ")} and more`;
}

const LOCALE: Record<string, string> = {
  NG: "en-NG",
  GH: "en-GH",
  KE: "en-KE",
  ZA: "en-ZA",
  GB: "en-GB",
  US: "en-US",
};

export async function loadStorefront(key: string) {
  const db = getDb();
  const store = await db.store.findFirst({
    where: { OR: [{ slug: key }, { domains: { some: { hostname: key } } }], status: "ACTIVE" },
    include: {
      categories: { orderBy: [{ position: "asc" }, { name: "asc" }] },
      zones: { where: { active: true }, orderBy: { position: "asc" } },
      paymentSetting: true,
      products: {
        where: { status: "ACTIVE" },
        orderBy: [{ position: "asc" }, { createdAt: "desc" }],
        include: {
          category: true,
          images: { orderBy: { position: "asc" } },
          optionGroups: {
            orderBy: { position: "asc" },
            include: { values: { orderBy: { position: "asc" } } },
          },
        },
      },
    },
  });
  return store;
}

type Loaded = NonNullable<Awaited<ReturnType<typeof loadStorefront>>>;

export function toPayload(
  s: Loaded,
  base: string,
  open: string | null,
  ch: {
    online: boolean;
    transfer: boolean;
    transferBank: boolean;
    first: "ONLINE" | "TRANSFER";
    protect?: boolean;
  },
): ScPayload {
  const m = (n: number) => toMajor(n, s.country as CountryCode);
  const ps = s.paymentSetting;
  const bank = ch.transferBank ? (ps?.manualBank as ScPayload["store"]["bank"]) : null;
  const week = Date.now() - 14 * 864e5;
  const products: ScProduct[] = s.products.map((p) => ({
    id: p.slug,
    n: p.name,
    p: m(p.price),
    was: p.compareAtPrice && p.compareAtPrice > p.price ? m(p.compareAtPrice) : null,
    c: p.category?.name ?? "Other",
    img: p.images.map((i) => i.url),
    sum: p.summary ?? "",
    f: p.facts,
    d: p.description ?? "",
    o: p.optionGroups
      .filter((g) => g.values.length)
      .map((g) =>
        g.values.some((v) => v.priceDelta > 0)
          ? { t: g.name, v: g.values.map((v) => v.value), a: g.values.map((v) => m(v.priceDelta)) }
          : { t: g.name, v: g.values.map((v) => v.value) },
      ),
    ...(() => {
      const ex = readExtras(p.extras);
      const qs = readQuestions(p.questions);
      return {
        ...(ex.length ? { ex: ex.map((x) => [x.name, m(x.price)] as [string, number]) } : {}),
        ...(qs.length
          ? {
              qs: qs.map(
                (q) =>
                  [q.label, q.type, q.required ? 1 : 0, q.hint] as [
                    string,
                    "text" | "long" | "date",
                    0 | 1,
                    string,
                  ],
              ),
            }
          : {}),
      };
    })(),
    stock: p.trackStock ? p.stock : null,
    isNew: p.createdAt.getTime() > week,
  }));
  const used = new Set(products.map((p) => p.c));
  const cats = [
    ...s.categories.map((c) => c.name).filter((c) => used.has(c)),
    ...(used.has("Other") ? ["Other"] : []),
  ];
  return {
    store: {
      name: s.name,
      slug: s.slug,
      desc: s.description ?? "",
      logo: s.logoUrl,
      wa: s.whatsapp ? s.whatsapp.replace(/\D/g, "") : null,
      email: s.supportEmail,
      address: s.address,
      currency: s.currency,
      locale: LOCALE[s.country] ?? "en-NG",
      prefix: s.orderPrefix,
      freeMin: s.freeDeliveryMin == null ? null : m(s.freeDeliveryMin),
      zones: s.zones.map((z) => ({
        n: z.name,
        fee: z.isPickup || z.method !== "FIXED" ? 0 : m(z.fee),
        pickup: z.isPickup,
        m: z.isPickup ? "PICKUP" : z.method,
        lo: z.feeLow == null ? null : m(z.feeLow),
        hi: z.feeHigh == null ? null : m(z.feeHigh),
        eta: z.eta ?? "",
        areas: z.areas ?? [],
        addr: z.pickupAddress ?? null,
      })),
      bank: bank?.accountNumber ? bank : null,
      cardSoon: false,
      pay: {
        online: ch.online,
        transfer: ch.transfer,
        first: ch.first,
        own: s.paymentSetting?.mode === "OWN_PAYSTACK",
        protect: ch.protect ?? false,
      },
      returns: s.returnPolicy === "CUSTOM" ? (s.returnPolicyText ?? "") : (RETURNS[s.returnPolicy] ?? ""),
      delivery: deliveryLine(s.zones.filter((z) => !z.isPickup).map((z) => z.name)),
      pickup: s.zones.some((z) => z.isPickup),
    },
    products,
    cats,
    base,
    open: open && products.some((p) => p.id === open) ? open : null,
  };
}
