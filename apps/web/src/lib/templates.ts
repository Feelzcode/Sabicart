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
  {
    id: "pro-fashion",
    name: "Zaria & Co.",
    look: "Pro Fashion",
    category: "FASHION",
    description:
      "Fabric, size and tailoring extras with the price updating as shoppers choose. Three styles.",
    tier: "pro",
  },
  {
    id: "pro-cakes",
    name: "Sweet Crumbs",
    look: "Pro Cakes & Pastries",
    category: "FOOD",
    description: "Size, flavour, the date it's needed and a message on the cake. Three styles.",
    tier: "pro",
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

/**
 * Pro industry storefronts. Demo stores for now (static pages under /pro): sellers can't use
 * them yet, because their option prices and calculators need per-option pricing on products.
 */
export interface ProDemo {
  id: string;
  /** Folder under /pro and position in the shared product-page and share-card demos. */
  k: string;
  i: number;
  name: string;
  look: string;
  kind: string;
  description: string;
  /** Unsplash photo ids for the card picture: storefront, then phone. */
  photos: [string, string];
  previewOnly?: boolean;
}
export const PRO_DEMOS: ProDemo[] = [
  {
    id: "pro-gadgets",
    k: "gadgets",
    i: 0,
    name: "Volt Hub",
    look: "Pro Gadgets",
    kind: "Gadgets",
    description: "Warranty options and quantity, in three styles: Spotlight, Boutique and Express.",
    photos: ["1505740420928-5e560c06d30e", "1546435770-a3e426bf472b"],
  },
  {
    id: "pro-jewellery",
    k: "jewellery",
    i: 2,
    name: "Àṣà Atelier Gold",
    look: "Pro Luxury & Jewellery",
    kind: "Fashion",
    description: "Finish, chain length and gift box, with estimated weight.",
    photos: ["1611107683227-e9060eccd846", "1569397288884-4d43d6738fbd"],
  },
  {
    id: "pro-realestate",
    k: "realestate",
    i: 3,
    name: "Keystone Homes",
    look: "Pro Real Estate",
    kind: "Real estate",
    description: "Listings with a payment estimate and inspection booking. No payment taken.",
    photos: ["1613977257363-707ba9348227", "1706808849777-96e0d7be3bb7"],
  },
  {
    id: "pro-building",
    k: "building",
    i: 4,
    name: "BuildRight Depot",
    look: "Pro Building Materials",
    kind: "Building materials",
    description: "Works out how many blocks or paving stones a wall or floor needs, with truck delivery.",
    photos: ["1641375863453-238c8b00b867", "1763665814482-bdf1016e4d29"],
  },
  {
    id: "pro-pharmacy",
    k: "pharmacy",
    i: 5,
    name: "CarePoint Pharmacy",
    look: "Pro Pharmacy",
    kind: "Pharmacy",
    description: "Pack sizes and pharmacist confirmation. Preview only until pharmacy licence checks exist.",
    photos: ["1631549916768-4119b2e5f926", "1587854692152-cbe660dbde88"],
    previewOnly: true,
  },
  {
    id: "pro-beauty",
    k: "beauty",
    i: 6,
    name: "Glow Shelf",
    look: "Pro Creams & Deodorants",
    kind: "Beauty",
    description: "Sizes and quantity for creams, sprays and body care.",
    photos: ["1642683496509-121deffa9cf0", "1690197090660-263b95156eff"],
  },
];
export const unsplash = (id: string, w = 900) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=70`;

/** Pro templates show their sample photos as thumbnails; the others have screenshots. */
const PRO_THUMB: Record<string, [string, string]> = {
  "pro-fashion": ["1625646741211-711bdd65c570", "1696962678565-bee84e6b9cb6"],
  "pro-cakes": ["1562777717-dc6984f65a63", "1621857584544-9e3d52a650df"],
};
export function templateThumb(id: string, kind: "phone" | "desk"): string {
  const p = PRO_THUMB[id];
  if (p) return unsplash(kind === "phone" ? p[1] : p[0], kind === "phone" ? 400 : 900);
  return kind === "phone" ? `/shots/${id}-home.webp` : `/templates/${id}-desk.webp`;
}
