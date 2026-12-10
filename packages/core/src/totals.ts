import { type Minor, percentOf } from "./money";
import { PLANS, type PlanId } from "./plans";

export interface CartLine {
  unitPrice: Minor;
  quantity: number;
}

export interface Zone {
  fee: Minor;
}

export interface TotalsInput {
  lines: CartLine[];
  zone: Zone | null;
  /** Free delivery when subtotal reaches this amount. null = off. */
  freeDeliveryMin?: Minor | null;
  discount?: Minor;
}

export interface Totals {
  subtotal: Minor;
  deliveryFee: Minor;
  discount: Minor;
  total: Minor;
  freeDeliveryApplied: boolean;
}

export function computeTotals({ lines, zone, freeDeliveryMin = null, discount = 0 }: TotalsInput): Totals {
  for (const l of lines) {
    if (!Number.isInteger(l.unitPrice) || l.unitPrice < 0) throw new Error("Invalid unit price");
    if (!Number.isInteger(l.quantity) || l.quantity < 1) throw new Error("Invalid quantity");
  }
  const subtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
  const freeDeliveryApplied = freeDeliveryMin != null && subtotal >= freeDeliveryMin;
  const deliveryFee = zone && !freeDeliveryApplied ? zone.fee : 0;
  const d = Math.min(Math.max(0, discount), subtotal);
  return { subtotal, deliveryFee, discount: d, total: subtotal - d + deliveryFee, freeDeliveryApplied };
}

/**
 * KobaCart's fee on a KobaCart Pay sale. Charged on the goods only, not on delivery.
 * Own Paystack and manual payments are free.
 */
export function platformFee(plan: PlanId, mode: "OWN_PAYSTACK" | "SABI_PAY" | "MANUAL", t: Totals): Minor {
  if (mode !== "SABI_PAY") return 0;
  return percentOf(t.subtotal - t.discount, PLANS[plan].sabiPayFeeBps);
}
