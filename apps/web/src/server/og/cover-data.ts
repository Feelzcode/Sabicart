import "server-only";
import { type CountryCode, toMajor } from "@sabicart/core";
import {
  COVER_FOR,
  coverBase,
  fitAccent,
  KIND_LABEL,
  type Look,
  LookSchema,
  readLook,
  type StyleId,
  tcOf,
} from "@/lib/look";
import { prettyUrl, storeUrl } from "@/lib/store-url";
import { getDb } from "@/server/db";
import type { CoverInput } from "./cover";

export async function loadCoverStore(slug: string) {
  return getDb().store.findFirst({
    where: { slug, status: "ACTIVE" },
    select: {
      name: true,
      slug: true,
      description: true,
      templateId: true,
      logoUrl: true,
      category: true,
      country: true,
      currency: true,
      returnPolicy: true,
      theme: true,
      updatedAt: true,
      zones: { where: { active: true }, select: { name: true, isPickup: true } },
      paymentSetting: { select: { onlineEnabled: true, transferEnabled: true } },
      products: {
        where: { status: "ACTIVE", images: { some: {} } },
        orderBy: [{ position: "asc" }, { createdAt: "desc" }],
        take: 12,
        select: {
          slug: true,
          name: true,
          price: true,
          trackStock: true,
          stock: true,
          images: { orderBy: { position: "asc" }, take: 3, select: { url: true } },
        },
      },
    },
  });
}
export type CoverStore = NonNullable<Awaited<ReturnType<typeof loadCoverStore>>>;

/** A dashboard preview may send unsaved changes; only these fields are honoured. */
export type Draft = Partial<Pick<Look, "cover" | "covx" | "acc" | "trust" | "warT" | "hero">> & {
  name?: string;
  tag?: string;
  logo?: string | null;
  tpl?: string;
};
export function readDraft(raw: string | null): Draft | null {
  if (!raw) return null;
  try {
    const j = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    const look = LookSchema.pick({
      cover: true,
      covx: true,
      acc: true,
      trust: true,
      warT: true,
      hero: true,
    }).safeParse(j);
    if (!look.success) return null;
    const str = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : undefined);
    return {
      ...look.data,
      name: str(j.name, 60),
      tag: str(j.tag, 70),
      logo: str(j.logo, 600) ?? null,
      tpl: str(j.tpl, 20),
    };
  } catch {
    return null;
  }
}

const RETURNS: Record<string, string> = { EXCHANGE_7_DAYS: "7-day exchange", REFUND_7_DAYS: "7-day returns" };

export function coverFor(s: CoverStore, d: Draft | null, n?: number) {
  const look = { ...readLook(s.theme), ...(d ?? {}) } as Look;
  const tpl = d?.tpl && tcOf(d.tpl) ? d.tpl : s.templateId;
  const tc = tcOf(tpl);
  const style = (look.cover ?? "classic") as StyleId | "classic";
  const acc = fitAccent(look.acc ?? tc.own, tc).hex;
  const money = (v: number) =>
    new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: s.currency,
      maximumFractionDigits: 0,
    }).format(toMajor(v, s.country as CountryCode));
  const facts: Record<string, string | null> = {
    del: (() => {
      const z = s.zones.filter((x) => !x.isPickup).map((x) => x.name);
      return z.length ? `Delivery to ${z[0]}${z.length > 1 ? " +more" : ""}` : null;
    })(),
    pick: s.zones.some((x) => x.isPickup) ? "Pickup available" : null,
    ret: RETURNS[s.returnPolicy] ?? null,
    war: look.warT ?? null,
    pay: s.paymentSetting?.onlineEnabled
      ? "Pay by card or transfer"
      : s.paymentSetting?.transferEnabled
        ? "Pay by bank transfer"
        : null,
  };
  const keys = look.trust
    ? (["del", "pick", "ret", "war", "pay"] as const).filter((k) => look.trust?.[k])
    : (["del", "ret"] as const);
  const chips = keys.map((k) => facts[k]).filter((x): x is string => Boolean(x));
  const inStock = s.products.filter((p) => !p.trackStock || (p.stock ?? 0) > 0);
  const pool = (inStock.length ? inStock : s.products).filter((p) => p.images[0]);
  const prods = pool
    .slice(0, n ?? 3)
    .map((p) => ({ src: p.images[0]?.url ?? "", n: p.name, p: money(p.price) }));
  const ownImg = look.hero?.img && !look.hero.img.startsWith("/templates/") ? look.hero.img : null;
  const input: CoverInput = {
    base: coverBase(acc),
    name: d?.name ?? s.name,
    tag: (d?.tag ?? s.description ?? "").trim(),
    logo: d?.logo !== undefined ? d.logo : s.logoUrl,
    addr: prettyUrl(storeUrl(s.slug)),
    kind: KIND_LABEL[s.category] ?? "Online store",
    chips,
    photo: ownImg
      ? { src: ownImg, fx: look.hero?.fx ?? 50, fy: look.hero?.fy ?? 30 }
      : prods[0]
        ? { src: prods[0].src, fx: 50, fy: 20 }
        : null,
    own: Boolean(ownImg),
    prods,
  };
  return {
    style,
    input,
    opt: style === "classic" ? {} : (look.covx?.[style] ?? {}),
    money,
    tpl,
    suggested: COVER_FOR[tpl],
  };
}
