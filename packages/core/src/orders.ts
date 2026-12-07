export type OrderStatus =
  | "AWAITING_PAYMENT"
  | "PAID"
  | "PACKED"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED"
  | "REFUNDED";

const NEXT: Record<OrderStatus, OrderStatus[]> = {
  AWAITING_PAYMENT: ["PAID", "CANCELLED"],
  PAID: ["PACKED", "SHIPPED", "REFUNDED", "CANCELLED"],
  PACKED: ["SHIPPED", "REFUNDED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "REFUNDED"],
  DELIVERED: ["REFUNDED"],
  CANCELLED: [],
  REFUNDED: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return NEXT[from].includes(to);
}

export function assertTransition(from: OrderStatus, to: OrderStatus): void {
  if (!canTransition(from, to)) throw new Error(`Order can't move from ${from} to ${to}`);
}

/** The single button the seller sees on an order card. */
export function nextAction(s: OrderStatus): { to: OrderStatus; label: string } | null {
  switch (s) {
    case "AWAITING_PAYMENT":
      return { to: "PAID", label: "Confirm payment" };
    case "PAID":
    case "PACKED":
      return { to: "SHIPPED", label: "Mark shipped" };
    case "SHIPPED":
      return { to: "DELIVERED", label: "Mark delivered" };
    default:
      return null;
  }
}

export function orderReference(prefix: string, n: number): string {
  return `${prefix.toUpperCase()}-${n}`;
}

/** Bank transfers hold stock for 24 hours by default. */
export const TRANSFER_HOLD_HOURS = 24;
export function holdExpiry(from: Date, hours = TRANSFER_HOLD_HOURS): Date {
  return new Date(from.getTime() + hours * 3_600_000);
}
