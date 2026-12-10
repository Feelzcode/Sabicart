import type { TemplateTier } from "@sabicart/core";

export type Category = "FASHION" | "FOOD" | "BEAUTY" | "GADGETS" | "OTHER";

export interface Template {
  id: string;
  name: string;
  look: string;
  /** "ANY" suits every kind of seller. */
  category: Category | "ANY";
  description: string;
  /** Default tier; admins can change it in /admin/templates. free = every plan, growth = included in Growth, pro = Pro Luxury. */
  tier: TemplateTier;
}

export const TEMPLATES: Template[] = [
  {
    id: "starter",
    name: "Kemi Essentials",
    look: "Starter",
    category: "ANY",
    description: "Clean default for any product. Category tabs, search and Quick Buy.",
    tier: "free",
  },
  {
    id: "atelier",
    name: "Àṣà Atelier",
    look: "Warm Editorial",
    category: "FASHION",
    description: "Ankara and bespoke fashion, with fabric swatches.",
    tier: "free",
  },
  {
    id: "boutique",
    name: "Sage Studio",
    look: "Social Boutique",
    category: "FASHION",
    description: "Looks like an Instagram profile. Tap a look to buy.",
    tier: "free",
  },
  {
    id: "streetwear",
    name: "Òru Wear",
    look: "Dark Streetwear",
    category: "FASHION",
    description: "Drop countdowns, night photos, bold type.",
    tier: "growth",
  },
  {
    id: "resort",
    name: "Ìmọ́lẹ̀ Resort",
    look: "Cream Luxury",
    category: "FASHION",
    description: "Calm luxury with a stylist chat button.",
    tier: "growth",
  },
  {
    id: "luxe",
    name: "Ìfé Boutique",
    look: "Cream Luxe",
    category: "FASHION",
    description: "Bags, watches, fragrance and gold, with gift wrapping.",
    tier: "pro",
  },
  {
    id: "jewellery",
    name: "Ọ̀ṣọ́ Fine Jewellery",
    look: "Dark Gold",
    category: "FASHION",
    description: "Black velvet and gold, karat and size options.",
    tier: "pro",
  },
  {
    id: "food",
    name: "Mama Tòkunbọ̀ Kitchen",
    look: "Quick Menu",
    category: "FOOD",
    description: "Menu with add-ons, delivery or pickup.",
    tier: "free",
  },
  {
    id: "beauty",
    name: "Dàn Beauty",
    look: "Blush Shelf",
    category: "BEAUTY",
    description: "Routine bundles, shade and length picker.",
    tier: "free",
  },
  {
    id: "gadgets",
    name: "Gidi Devices",
    look: "Tech Counter",
    category: "GADGETS",
    description: "New or UK used, storage options and warranty.",
    tier: "free",
  },
];

export const CATEGORIES: { id: Category; label: string }[] = [
  { id: "FASHION", label: "Fashion & bags" },
  { id: "FOOD", label: "Food & drinks" },
  { id: "BEAUTY", label: "Beauty & hair" },
  { id: "GADGETS", label: "Phones & gadgets" },
  { id: "OTHER", label: "Something else" },
];

/** Stored admin choices. Older rows may still say "paid", which means Growth. */
export type TemplateRules = Record<string, { on: boolean; tier: TemplateTier | "paid" }>;

/** Templates a seller can pick for this category, after admin rules. Starter is always offered. */
export function templatesFor(c: Category, rules: TemplateRules = {}) {
  const on = TEMPLATES.filter((t) => rules[t.id]?.on !== false);
  const match = on.filter((t) => t.category === c || t.category === "ANY");
  return match.length > 1 ? match : on.filter((t) => t.category === "FASHION" || t.category === "ANY");
}

export const tierOf = (id: string, rules: TemplateRules = {}): TemplateTier => {
  const r = rules[id]?.tier;
  if (r === "paid") return "growth";
  return r ?? TEMPLATES.find((t) => t.id === id)?.tier ?? "free";
};

export const TIER_LABEL: Record<TemplateTier, string> = {
  free: "Every plan",
  growth: "Growth",
  pro: "Pro Luxury",
};
