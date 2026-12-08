export type Category = "FASHION" | "FOOD" | "BEAUTY" | "GADGETS" | "OTHER";

export interface Template {
  id: string;
  name: string;
  look: string;
  /** "ANY" suits every kind of seller. */
  category: Category | "ANY";
  description: string;
  /** Default tier; admins can change it in /admin/templates. */
  tier: "free" | "paid";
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
    tier: "paid",
  },
  {
    id: "resort",
    name: "Ìmọ́lẹ̀ Resort",
    look: "Cream Luxury",
    category: "FASHION",
    description: "Calm luxury with a stylist chat button.",
    tier: "paid",
  },
  {
    id: "luxe",
    name: "Ìfé Boutique",
    look: "Cream Luxe",
    category: "FASHION",
    description: "Bags, watches, fragrance and gold, with gift wrapping.",
    tier: "paid",
  },
  {
    id: "jewellery",
    name: "Ọ̀ṣọ́ Fine Jewellery",
    look: "Dark Gold",
    category: "FASHION",
    description: "Black velvet and gold, karat and size options.",
    tier: "paid",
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

export type TemplateRules = Record<string, { on: boolean; tier: "free" | "paid" }>;

/** Templates a seller can pick for this category, after admin rules. Starter is always offered. */
export function templatesFor(c: Category, rules: TemplateRules = {}) {
  const on = TEMPLATES.filter((t) => rules[t.id]?.on !== false);
  const match = on.filter((t) => t.category === c || t.category === "ANY");
  return match.length > 1 ? match : on.filter((t) => t.category === "FASHION" || t.category === "ANY");
}

export const tierOf = (id: string, rules: TemplateRules = {}) =>
  rules[id]?.tier ?? TEMPLATES.find((t) => t.id === id)?.tier ?? "free";
