import { describe, expect, it } from "vitest";
import {
  canTransition,
  checkLimit,
  computeTotals,
  type DayHours,
  formatMoney,
  holdExpiry,
  nextAction,
  openState,
  orderReference,
  platformFee,
  slugify,
  toE164,
  toMinor,
  validateDay,
  validateStoreSlug,
  variantKey,
} from "../src";
import { namesMatch } from "../src/names";

describe("money", () => {
  it("formats naira without decimals", () => {
    expect(formatMoney(4_250_000)).toBe("₦42,500");
    expect(formatMoney(toMinor(4.99, "GB"), "GB")).toBe("£4.99");
    expect(formatMoney(2000, "CI")).toBe(`CFA${(2000).toLocaleString("fr-CI")}`);
  });
});

describe("totals", () => {
  const zone = { fee: toMinor(4_000) };
  it("adds delivery to the subtotal", () => {
    const t = computeTotals({ lines: [{ unitPrice: toMinor(42_000), quantity: 1 }], zone });
    expect(t).toMatchObject({
      subtotal: 4_200_000,
      deliveryFee: 400_000,
      total: 4_600_000,
      freeDeliveryApplied: false,
    });
  });
  it("applies free delivery at the threshold", () => {
    const t = computeTotals({
      lines: [{ unitPrice: toMinor(25_000), quantity: 2 }],
      zone,
      freeDeliveryMin: toMinor(50_000),
    });
    expect(t.deliveryFee).toBe(0);
    expect(t.freeDeliveryApplied).toBe(true);
  });
  it("never lets a discount exceed the subtotal", () => {
    const t = computeTotals({ lines: [{ unitPrice: 1000, quantity: 1 }], zone: null, discount: 5000 });
    expect(t.total).toBe(0);
  });
  it("rejects bad quantities", () => {
    expect(() => computeTotals({ lines: [{ unitPrice: 1000, quantity: 0 }], zone: null })).toThrow();
  });
  it("charges the platform fee on goods only, and only on SabiCart Pay", () => {
    const t = computeTotals({ lines: [{ unitPrice: toMinor(42_000), quantity: 1 }], zone });
    expect(platformFee("GROWTH", "SABI_PAY", t)).toBe(63_000); // 1.5% of ₦42,000 = ₦630
    expect(platformFee("STARTER", "SABI_PAY", t)).toBe(105_000);
    expect(platformFee("GROWTH", "OWN_PAYSTACK", t)).toBe(0);
    expect(platformFee("PRO", "MANUAL", t)).toBe(0);
  });
});

describe("plans", () => {
  it("enforces limits", () => {
    expect(checkLimit("STARTER", "maxProducts", 24)).toBeNull();
    expect(checkLimit("STARTER", "maxProducts", 25)).toMatch(/25 products/);
    expect(checkLimit("GROWTH", "maxProducts", 10_000)).toBeNull();
    expect(checkLimit("GROWTH", "maxStores", 2)).toMatch(/2 stores/);
  });
});

describe("orders", () => {
  it("only allows valid status moves", () => {
    expect(canTransition("AWAITING_PAYMENT", "PAID")).toBe(true);
    expect(canTransition("AWAITING_PAYMENT", "SHIPPED")).toBe(false);
    expect(canTransition("DELIVERED", "PAID")).toBe(false);
    expect(nextAction("PAID")?.label).toBe("Mark shipped");
    expect(orderReference("as", 1043)).toBe("AS-1043");
    expect(holdExpiry(new Date("2026-12-07T10:00:00Z")).toISOString()).toBe("2026-12-08T10:00:00.000Z");
  });
});

describe("hours", () => {
  const week: DayHours[] = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
    weekday,
    isOpen: weekday !== 6,
    opensAt: "09:00",
    closesAt: "19:00",
  }));
  it("is open on Monday 10am in Lagos", () => {
    // 2026-12-07 is a Monday; 09:00 UTC = 10:00 WAT
    expect(openState(week, [], new Date("2026-12-07T09:00:00Z"), "Africa/Lagos")).toEqual({
      open: true,
      closesAt: "19:00",
    });
  });
  it("reports the next opening when closed", () => {
    const s = openState(week, [], new Date("2026-12-13T12:00:00Z"), "Africa/Lagos"); // Sunday
    expect(s).toEqual({ open: false, reason: "closed", reopens: { weekday: 0, at: "09:00" } });
  });
  it("respects holidays", () => {
    const s = openState(
      week,
      [{ startsOn: "2026-12-24", endsOn: "2026-12-26", reason: "Christmas break" }],
      new Date("2026-12-24T10:00:00Z"),
      "Africa/Lagos",
    );
    expect(s.open).toBe(false);
  });
  it("validates times", () => {
    expect(validateDay({ weekday: 0, isOpen: true, opensAt: "19:00", closesAt: "09:00" })).toMatch(/after/);
  });
});

describe("slugs and phones", () => {
  it("slugifies Yoruba names", () => {
    expect(slugify("Àṣà Atelier!")).toBe("asa-atelier");
    expect(validateStoreSlug("admin")).toMatch(/reserved/);
    expect(validateStoreSlug("asa-atelier")).toBeNull();
    expect(variantKey({ Size: "M", Colour: "Red" })).toBe("colour=red|size=m");
  });
  it("normalises phone numbers", () => {
    expect(toE164("NG", "0801 234 5678")).toBe("+2348012345678");
    expect(toE164("NG", "+234 801 234 5678")).toBe("+2348012345678");
    expect(toE164("GB", "07700 900077")).toBe("+447700900077");
  });
});

import { resolveTenant } from "../src";

describe("tenant", () => {
  it("routes subdomains, custom domains and the platform", () => {
    expect(resolveTenant("asa-atelier.sabicart.ng", "sabicart.ng")).toEqual({
      kind: "subdomain",
      slug: "asa-atelier",
    });
    expect(resolveTenant("sabicart.ng", "sabicart.ng")).toBeNull();
    expect(resolveTenant("www.sabicart.ng", "sabicart.ng")).toBeNull();
    expect(resolveTenant("shop.asaatelier.com", "sabicart.ng")).toEqual({
      kind: "custom",
      hostname: "shop.asaatelier.com",
    });
    expect(resolveTenant("sabicart-git-main.vercel.app", "sabicart.ng")).toBeNull();
    expect(resolveTenant("asa-atelier.localhost:3000", "localhost:3000")).toEqual({
      kind: "subdomain",
      slug: "asa-atelier",
    });
  });
});

describe("namesMatch", () => {
  it("allows order changes and short forms", () => {
    expect(namesMatch("Tolu Adebayo", "ADEBAYO TOLULOPE")).toBe(true);
    expect(namesMatch("Àṣà Ọlá", "ASA OLA ENTERPRISES")).toBe(true);
  });
  it("rejects a different person or a single name", () => {
    expect(namesMatch("Tolu Adebayo", "OKONKWO CHINEDU")).toBe(false);
    expect(namesMatch("Tolu", "ADEBAYO TOLULOPE")).toBe(false);
    expect(namesMatch("Tolu Adebayo", "ADEBAYO")).toBe(false);
  });
});
