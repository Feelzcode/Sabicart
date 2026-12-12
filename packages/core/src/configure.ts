import type { Minor } from "./money";

/**
 * Product configuration: prices on option choices, paid extras and questions for the buyer.
 * One set of rules for the seller form, the storefront and the server that prices the order.
 * All amounts are minor units (kobo for NGN).
 */

export const CONFIG_LIMITS = {
  extras: 6,
  questions: 4,
  extraName: 60,
  questionLabel: 60,
  hint: 80,
  shortAnswer: 120,
  longAnswer: 500,
} as const;

export type QuestionType = "text" | "long" | "date";
export const QUESTION_TYPES: { id: QuestionType; label: string }[] = [
  { id: "text", label: "Short answer" },
  { id: "long", label: "Long text" },
  { id: "date", label: "Date" },
];

export interface ProductExtra {
  name: string;
  price: Minor;
}

export interface ProductQuestion {
  label: string;
  type: QuestionType;
  required: boolean;
  hint: string;
}

export interface OptionGroupPriced {
  name: string;
  values: { value: string; add: Minor }[];
}

/** Lowest unit price a buyer can pay, per currency. Admin can change these. */
export const DEFAULT_PRICE_FLOOR: Record<string, Minor> = {
  NGN: 10_000, // ₦100
  GHS: 100, // GH₵1
  KES: 1_000, // KSh10
  ZAR: 500, // R5
};

export function priceFloor(currency: string, overrides?: Record<string, number> | null): Minor {
  const o = overrides?.[currency.toUpperCase()];
  if (typeof o === "number" && Number.isInteger(o) && o >= 0) return o;
  return DEFAULT_PRICE_FLOOR[currency.toUpperCase()] ?? 0;
}

/** Reads the stored extras safely: anything malformed is dropped. */
export function readExtras(raw: unknown): ProductExtra[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (x): x is ProductExtra =>
        !!x &&
        typeof x === "object" &&
        typeof (x as ProductExtra).name === "string" &&
        Number.isInteger((x as ProductExtra).price) &&
        (x as ProductExtra).price > 0,
    )
    .map((x) => ({ name: x.name.trim().slice(0, CONFIG_LIMITS.extraName), price: x.price }))
    .filter((x) => x.name)
    .slice(0, CONFIG_LIMITS.extras);
}

/** Reads the stored questions safely: anything malformed is dropped. */
export function readQuestions(raw: unknown): ProductQuestion[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x) => !!x && typeof x === "object" && typeof (x as ProductQuestion).label === "string")
    .map((x) => {
      const q = x as Partial<ProductQuestion>;
      const type: QuestionType = q.type === "long" || q.type === "date" ? q.type : "text";
      return {
        label: String(q.label).trim().slice(0, CONFIG_LIMITS.questionLabel),
        type,
        required: q.required === true,
        hint: typeof q.hint === "string" ? q.hint.trim().slice(0, CONFIG_LIMITS.hint) : "",
      };
    })
    .filter((q) => q.label)
    .slice(0, CONFIG_LIMITS.questions);
}

/** unit = base + each chosen option's price + each chosen extra's price. */
export function unitPrice(base: Minor, choiceAdds: Minor[], extraPrices: Minor[]): Minor {
  const all = [base, ...choiceAdds, ...extraPrices];
  for (const n of all) if (!Number.isInteger(n) || n < 0) throw new Error("Invalid price");
  return all.reduce((a, b) => a + b, 0);
}

/** "YYYY-MM-DD" for today in the store's time zone. */
export function todayIn(timeZone: string, now = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const validDate = (s: string) => ISO_DATE.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

export interface ConfiguredLine {
  choices: { group: string; value: string; add: Minor }[];
  extras: ProductExtra[];
  answers: { label: string; type: QuestionType; answer: string }[];
  base: Minor;
  unit: Minor;
}

export type ConfigResult = { ok: true; line: ConfiguredLine } | { ok: false; error: string };

/**
 * Prices and checks one order line on the server. The browser's own total is never used:
 * prices come from the product as stored now.
 */
export function configureLine(input: {
  productName: string;
  base: Minor;
  groups: OptionGroupPriced[];
  chosen: Record<string, string>;
  extras: ProductExtra[];
  questions: ProductQuestion[];
  pickedExtras: string[];
  answers: string[];
  today: string;
  floor: Minor;
}): ConfigResult {
  const choices: ConfiguredLine["choices"] = [];
  for (const g of input.groups) {
    const v = input.chosen[g.name];
    if (v === undefined) continue;
    const hit = g.values.find((x) => x.value === v);
    if (!hit) return { ok: false, error: `Please choose the options for ${input.productName}.` };
    choices.push({ group: g.name, value: hit.value, add: hit.add });
  }
  const picked = [...new Set(input.pickedExtras.map((s) => s.trim()))].filter(Boolean);
  const extras: ProductExtra[] = [];
  for (const name of picked) {
    const hit = input.extras.find((x) => x.name === name);
    if (!hit)
      return {
        ok: false,
        error: `An extra for ${input.productName} has changed. Please refresh the page and choose again.`,
      };
    extras.push(hit);
  }
  if (input.answers.length > input.questions.length)
    return {
      ok: false,
      error: `The questions for ${input.productName} have changed. Please refresh the page.`,
    };
  const answers: ConfiguredLine["answers"] = [];
  for (const [i, q] of input.questions.entries()) {
    const a = String(input.answers[i] ?? "").trim();
    const max = q.type === "long" ? CONFIG_LIMITS.longAnswer : CONFIG_LIMITS.shortAnswer;
    if (!a) {
      if (q.required) return { ok: false, error: `Please add ${lower(q.label)} for ${input.productName}.` };
      continue;
    }
    if (a.length > max) return { ok: false, error: `${q.label} is too long (up to ${max} characters).` };
    if (q.type === "date") {
      if (!validDate(a)) return { ok: false, error: `Please pick a date for ${lower(q.label)}.` };
      if (a < input.today) return { ok: false, error: `${q.label}: please pick today or a later date.` };
    }
    answers.push({ label: q.label, type: q.type, answer: a });
  }
  const unit = unitPrice(
    input.base,
    choices.map((c) => c.add),
    extras.map((e) => e.price),
  );
  if (unit < input.floor) return { ok: false, error: `${input.productName} can't be sold at this price.` };
  return { ok: true, line: { choices, extras, answers, base: input.base, unit } };
}

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** One line of text for messages and receipts: "Emerald, XL, Gift wrap · Date you need it: 2026-12-18". */
export function describeLine(line: Pick<ConfiguredLine, "choices" | "extras" | "answers">): string {
  const picks = [...line.choices.map((c) => c.value), ...line.extras.map((e) => e.name)].join(", ");
  const ans = line.answers.map((a) => `${a.label}: ${a.answer}`).join(" · ");
  return [picks, ans].filter(Boolean).join(" · ");
}

/** Reads an order line's saved snapshot. null for orders placed before snapshots existed. */
export function readLineConfig(raw: unknown): Pick<ConfiguredLine, "choices" | "extras" | "answers"> | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const arr = (x: unknown) => (Array.isArray(x) ? x : []);
  return {
    choices: arr(r.choices)
      .filter((c) => c && typeof c.value === "string")
      .map((c) => ({ group: String(c.group ?? ""), value: String(c.value), add: Number(c.add) || 0 })),
    extras: arr(r.extras)
      .filter((e) => e && typeof e.name === "string")
      .map((e) => ({ name: String(e.name), price: Number(e.price) || 0 })),
    answers: arr(r.answers)
      .filter((a) => a && typeof a.label === "string" && typeof a.answer === "string")
      .map((a) => ({
        label: String(a.label),
        type: (a.type === "long" || a.type === "date" ? a.type : "text") as QuestionType,
        answer: String(a.answer),
      })),
  };
}

/**
 * What the buyer chose, for orders, receipts and messages. Reads the snapshot when there is one,
 * otherwise the plain options of older orders. `money` formats extra costs, e.g. "XL (+₦2,000)".
 */
export function lineDetail(
  options: unknown,
  config: unknown,
  money?: (minor: number) => string,
): { picks: string; answers: { label: string; answer: string }[] } {
  const cfg = readLineConfig(config);
  const plus = (n: number) => (money && n > 0 ? ` (+${money(n)})` : "");
  if (!cfg) {
    const o = options && typeof options === "object" ? Object.values(options as Record<string, string>) : [];
    return { picks: o.map(String).join(", "), answers: [] };
  }
  const picks = [
    ...cfg.choices.map((c) => `${c.value}${plus(c.add)}`),
    ...cfg.extras.map((e) => `${e.name}${plus(e.price)}`),
  ].join(", ");
  return { picks, answers: cfg.answers.map((a) => ({ label: a.label, answer: a.answer })) };
}
