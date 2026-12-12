import { describe, expect, it } from "vitest";
import {
  computeTotals,
  configureLine,
  describeLine,
  formatMoney,
  lineDetail,
  priceFloor,
  readExtras,
  readQuestions,
  unitPrice,
} from "../src";

const base = {
  productName: "Amaka Wrap Midi Dress",
  base: 4_200_000,
  groups: [
    {
      name: "Fabric",
      values: [
        { value: "Copper", add: 0 },
        { value: "Emerald", add: 400_000 },
      ],
    },
    {
      name: "Size",
      values: [
        { value: "M", add: 0 },
        { value: "XL", add: 200_000 },
      ],
    },
  ],
  chosen: { Fabric: "Emerald", Size: "XL" },
  extras: [
    { name: "Express tailoring", price: 1_000_000 },
    { name: "Gift wrap", price: 150_000 },
  ],
  questions: [
    { label: "Date you need it", type: "date" as const, required: true, hint: "The day of your event" },
    { label: "Note for the tailor", type: "text" as const, required: false, hint: "" },
    { label: "Special instructions", type: "long" as const, required: false, hint: "" },
  ],
  pickedExtras: ["Express tailoring"],
  answers: ["2026-12-20", "Shorter sleeves", ""],
  today: "2026-12-12",
  floor: 10_000,
};

describe("product configuration pricing", () => {
  it("unit = base + choices + extras", () => {
    const r = configureLine(base);
    expect(r.ok && r.line.unit).toBe(4_200_000 + 400_000 + 200_000 + 1_000_000);
  });
  it("total = unit × qty + delivery", () => {
    const r = configureLine(base);
    if (!r.ok) throw new Error(r.error);
    const t = computeTotals({ lines: [{ unitPrice: r.line.unit, quantity: 2 }], zone: { fee: 250_000 } });
    expect(t.total).toBe(r.line.unit * 2 + 250_000);
  });
  it("blocks a missing required answer", () => {
    const r = configureLine({ ...base, answers: ["", "", ""] });
    expect(r).toEqual({ ok: false, error: "Please add date you need it for Amaka Wrap Midi Dress." });
  });
  it("refuses a past date and a bad date", () => {
    expect(configureLine({ ...base, answers: ["2026-12-11"] }).ok).toBe(false);
    expect(configureLine({ ...base, answers: ["tomorrow"] }).ok).toBe(false);
    expect(configureLine({ ...base, answers: ["2026-12-12"] }).ok).toBe(true);
  });
  it("refuses an extra the product doesn't have", () => {
    expect(configureLine({ ...base, pickedExtras: ["Free gold"] }).ok).toBe(false);
  });
  it("refuses an option value the product doesn't have", () => {
    expect(configureLine({ ...base, chosen: { Fabric: "Silk" } }).ok).toBe(false);
  });
  it("refuses too many answers and over-long answers", () => {
    expect(configureLine({ ...base, answers: ["2026-12-20", "", "", "x"] }).ok).toBe(false);
    expect(configureLine({ ...base, answers: ["2026-12-20", "x".repeat(121)] }).ok).toBe(false);
    expect(configureLine({ ...base, answers: ["2026-12-20", "", "x".repeat(500)] }).ok).toBe(true);
  });
  it("applies the price floor", () => {
    expect(configureLine({ ...base, base: 5_000, chosen: {}, pickedExtras: [] }).ok).toBe(false);
  });
  it("snapshot text", () => {
    const r = configureLine(base);
    if (!r.ok) throw new Error();
    expect(describeLine(r.line)).toBe(
      "Emerald, XL, Express tailoring · Date you need it: 2026-12-20 · Note for the tailor: Shorter sleeves",
    );
  });
  it("floors per currency with overrides", () => {
    expect(priceFloor("NGN")).toBe(10_000);
    expect(priceFloor("GHS")).toBe(100);
    expect(priceFloor("NGN", { NGN: 50_000 })).toBe(50_000);
  });
  it("reads stored data safely", () => {
    expect(
      readExtras([{ name: "A", price: 100 }, { name: "", price: 5 }, { name: "B", price: -1 }, "x"]),
    ).toEqual([{ name: "A", price: 100 }]);
    expect(readQuestions([{ label: "Q", type: "weird" }])).toEqual([
      { label: "Q", type: "text", required: false, hint: "" },
    ]);
  });
  it("rejects negative prices", () => {
    expect(() => unitPrice(100, [-50], [])).toThrow();
  });
  it("order text reads the snapshot, and old orders still work", () => {
    const r = configureLine(base);
    if (!r.ok) throw new Error();
    const d = lineDetail({ Fabric: "Emerald", Size: "XL" }, JSON.parse(JSON.stringify(r.line)), (n) =>
      formatMoney(n),
    );
    expect(d.picks).toBe("Emerald (+₦4,000), XL (+₦2,000), Express tailoring (+₦10,000)");
    expect(d.answers).toEqual([
      { label: "Date you need it", answer: "2026-12-20" },
      { label: "Note for the tailor", answer: "Shorter sleeves" },
    ]);
    expect(lineDetail({ Size: "M" }, null)).toEqual({ picks: "M", answers: [] });
  });
});
