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
  /** Fee per sale on SabiCart Pay, in basis points. Own Paystack and manual payments pay 0. */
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
}

export const PLANS: Record<PlanId, PlanLimits> = {
  STARTER: {
    name: "Starter",
    monthly: 0,
    yearly: 0,
    maxProducts: 25,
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
  },
  GROWTH: {
    name: "Growth",
    monthly: 5_000_00,
    yearly: 50_000_00,
    maxProducts: null,
    maxDeliveryZones: null,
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
    whatsappSellerAlerts: false,
    whatsappBuyerUpdates: false,
  },
  PRO: {
    name: "Pro Brand",
    monthly: 15_000_00,
    yearly: 150_000_00,
    maxProducts: null,
    maxDeliveryZones: null,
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
  },
};

export type Feature = Exclude<
  keyof PlanLimits,
  `max${string}` | "name" | "monthly" | "yearly" | "sabiPayFeeBps"
>;

export function can(plan: PlanId, feature: Feature): boolean {
  return PLANS[plan][feature];
}

/** Returns null when allowed, or a short reason when the plan limit is reached. */
export function checkLimit(
  plan: PlanId,
  kind: "maxProducts" | "maxDeliveryZones" | "maxStores" | "maxStaff",
  current: number,
): string | null {
  const max = PLANS[plan][kind];
  if (max === null || current < max) return null;
  const what = {
    maxProducts: "products",
    maxDeliveryZones: "delivery areas",
    maxStores: "stores",
    maxStaff: "staff accounts",
  }[kind];
  return `${PLANS[plan].name} allows ${max} ${what}. Upgrade to add more.`;
}
