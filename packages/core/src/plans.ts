export type PlanId = "STARTER" | "GROWTH" | "PRO";

export interface PlanLimits {
  name: string;
  /** NGN minor units */
  monthly: number;
  yearly: number;
  maxProducts: number | null;
  maxDeliveryZones: number | null;
  maxStores: number;
  maxStaff: number;
  /** Fee per sale on KobaCart Pay, in basis points. Own Paystack and manual payments pay 0. */
  sabiPayFeeBps: number;
  customDomain: boolean;
  premiumTemplates: boolean;
  removeBadge: boolean;
  anyBrandColour: boolean;
  allFonts: boolean;
  reorderSections: boolean;
  whatsappLogin: boolean;
  whatsappSellerAlerts: boolean;
  whatsappBuyerUpdates: boolean;
  /** WhatsApp messages included each month. */
  waMonthly: number;
}

export const PLANS: Record<PlanId, PlanLimits> = {
  STARTER: {
    name: "Starter",
    monthly: 0,
    yearly: 0,
    maxProducts: 20,
    maxDeliveryZones: 3,
    maxStores: 1,
    maxStaff: 1,
    sabiPayFeeBps: 250,
    customDomain: false,
    premiumTemplates: false,
    removeBadge: false,
    anyBrandColour: false,
    allFonts: false,
    reorderSections: false,
    whatsappLogin: false,
    whatsappSellerAlerts: false,
    whatsappBuyerUpdates: false,
    waMonthly: 0,
  },
  GROWTH: {
    name: "Growth",
    monthly: 5_000_00,
    yearly: 50_000_00,
    maxProducts: 50,
    maxDeliveryZones: 8,
    maxStores: 2,
    maxStaff: 1,
    sabiPayFeeBps: 150,
    customDomain: true,
    premiumTemplates: true,
    removeBadge: true,
    anyBrandColour: true,
    allFonts: true,
    reorderSections: true,
    whatsappLogin: true,
    whatsappSellerAlerts: true,
    whatsappBuyerUpdates: false,
    waMonthly: 0,
  },
  PRO: {
    name: "Pro Brand",
    monthly: 15_000_00,
    yearly: 150_000_00,
    maxProducts: 100,
    maxDeliveryZones: 15,
    maxStores: 5,
    maxStaff: 5,
    sabiPayFeeBps: 50,
    customDomain: true,
    premiumTemplates: true,
    removeBadge: true,
    anyBrandColour: true,
    allFonts: true,
    reorderSections: true,
    whatsappLogin: true,
    whatsappSellerAlerts: true,
    whatsappBuyerUpdates: true,
    waMonthly: 150,
  },
};

export type Feature = Exclude<
  keyof PlanLimits,
  `max${string}` | "name" | "monthly" | "yearly" | "sabiPayFeeBps" | "waMonthly"
>;

export function can(plan: PlanId, feature: Feature): boolean {
  return PLANS[plan][feature];
}

/** Returns null when allowed, or a short reason when the plan limit is reached. `extra` adds bought capacity. */
export function checkLimit(
  plan: PlanId,
  kind: "maxProducts" | "maxDeliveryZones" | "maxStores" | "maxStaff",
  current: number,
  extra = 0,
): string | null {
  const base = PLANS[plan][kind];
  if (base === null) return null;
  const max = base + extra;
  if (current < max) return null;
  const what = {
    maxProducts: "products",
    maxDeliveryZones: "delivery options",
    maxStores: "stores",
    maxStaff: "staff accounts",
  }[kind];
  return `${PLANS[plan].name} allows ${max} ${what}. Upgrade to add more.`;
}

/* ───────────── Billing: prices, paid features and template tiers ───────────── */

export type Interval = "MONTHLY" | "YEARLY";

/** Everything KobaCart sells, in kobo. Admin can change these in /admin/prices. */
export interface Catalog {
  GROWTH: { MONTHLY: number; YEARLY: number };
  PRO: { MONTHLY: number; YEARLY: number };
  /** +20 product slots, once per store, ever. */
  slots: number;
  /** Growth template bought on Starter. */
  tplGrowth: number;
  /** Pro Luxury template bought on Growth. */
  tplPro: number;
  /** Remove the "Powered by" badge for a year (Starter). */
  badge: number;
  /** Setup to connect a domain the seller already owns. */
  domainConnect: number;
  /** Setup when KobaCart buys a new domain, on top of the domain price. */
  domainNew: number;
  /** Domain endings and what the registrar charges for 1 year. */
  tlds: [string, number][];
  /** WhatsApp message bundles: [messages, price]. */
  wa: [number, number][];
}

export const DEFAULT_CATALOG: Catalog = {
  GROWTH: { MONTHLY: 5_000_00, YEARLY: 50_000_00 },
  PRO: { MONTHLY: 15_000_00, YEARLY: 150_000_00 },
  slots: 2_000_00,
  tplGrowth: 3_500_00,
  tplPro: 8_500_00,
  badge: 10_000_00,
  domainConnect: 1_500_00,
  domainNew: 4_500_00,
  tlds: [
    [".com", 18_000_00],
    [".com.ng", 7_500_00],
    [".ng", 16_000_00],
    [".shop", 5_000_00],
    [".store", 6_000_00],
  ],
  wa: [
    [100, 2_500_00],
    [300, 6_500_00],
    [800, 16_000_00],
  ],
};

export type PaidFeature =
  | "subs"
  | "slots"
  | "tpl"
  | "badge"
  | "domain"
  | "domainNew"
  | "wa"
  | "ship"
  | "protect";
/** live: can be bought. soon: shown, can't be bought yet. off: hidden. */
export type FeatureState = "live" | "soon" | "off";
export const PAID_FEATURES: [PaidFeature, string][] = [
  ["subs", "Plan upgrades and renewals"],
  ["slots", "+20 product slots"],
  ["tpl", "Template purchases"],
  ["badge", "Remove the “Powered by” badge"],
  ["domain", "Connect a domain the seller owns"],
  ["domainNew", "Buy and set up a new domain"],
  ["wa", "WhatsApp message credits"],
  ["ship", "Automatic delivery (courier prices, booking, tracking)"],
  [
    "protect",
    "“Protected by KobaCart” label on KobaCart Pay (turn on only after Paystack confirms refunds in writing)",
  ],
];
export const DEFAULT_FEATURES: Record<PaidFeature, FeatureState> = {
  subs: "live",
  slots: "live",
  tpl: "live",
  badge: "live",
  domain: "live",
  domainNew: "live",
  wa: "soon",
  ship: "soon",
  protect: "off",
};

/** Number of products in the one-time top-up. */
export const SLOT_PACK = 20;
/** Starter stores that joined before the new limits keep 25 products. */
export const LEGACY_STARTER_PRODUCTS = 25;

/** How many products a store can have on a plan, with its bought top-up. */
export function productLimit(plan: PlanId, o: { slots?: boolean; legacy?: boolean } = {}): number {
  const base = plan === "STARTER" && o.legacy ? LEGACY_STARTER_PRODUCTS : (PLANS[plan].maxProducts ?? 0);
  return base + (o.slots ? SLOT_PACK : 0);
}

export const planPrice = (c: Catalog, plan: PlanId, i: Interval) => (plan === "STARTER" ? 0 : c[plan][i]);

/** Value of the unused part of a paid period, in kobo (credit when upgrading). */
export function unusedValue(paid: number, start: Date | null, end: Date | null, now = new Date()): number {
  if (!paid || !start || !end) return 0;
  const all = end.getTime() - start.getTime(),
    left = end.getTime() - now.getTime();
  if (all <= 0 || left <= 0) return 0;
  // Whole naira only, rounded down.
  return Math.floor((paid * Math.min(left, all)) / all / 100) * 100;
}

/** Template tiers: free on every plan, included in Growth, or included in Pro. */
export type TemplateTier = "free" | "growth" | "pro";
const RANK: Record<PlanId, number> = { STARTER: 0, GROWTH: 1, PRO: 2 };
const NEED: Record<TemplateTier, number> = { free: 0, growth: 1, pro: 2 };

/** What a seller on `plan` can do with a template of `tier`. */
export function templateAccess(
  tier: TemplateTier,
  plan: PlanId,
  owned: boolean,
): "included" | "owned" | "buy" | "upgrade" {
  if (RANK[plan] >= NEED[tier]) return "included";
  if (owned) return "owned";
  // Growth templates can be bought on Starter, Pro Luxury ones on Growth.
  return RANK[plan] === NEED[tier] - 1 ? "buy" : "upgrade";
}

export const templatePrice = (c: Catalog, tier: TemplateTier) => (tier === "pro" ? c.tplPro : c.tplGrowth);
