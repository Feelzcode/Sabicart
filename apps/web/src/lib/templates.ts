export type Category = "FASHION" | "FOOD" | "BEAUTY" | "GADGETS" | "OTHER";

export interface Template {
  id: string;
  name: string;
  look: string;
  category: Category;
  description: string;
}

export const TEMPLATES: Template[] = [
  {
    id: "atelier",
    name: "Àṣà Atelier",
    look: "Warm Editorial",
    category: "FASHION",
    description: "Ankara and bespoke fashion, with fabric swatches.",
  },
  {
    id: "boutique",
    name: "Sage Studio",
    look: "Social Boutique",
    category: "FASHION",
    description: "Looks like an Instagram profile. Tap a look to buy.",
  },
  {
    id: "streetwear",
    name: "Òru Wear",
    look: "Dark Streetwear",
    category: "FASHION",
    description: "Drop countdowns, night photos, bold type.",
  },
  {
    id: "resort",
    name: "Ìmọ́lẹ̀ Resort",
    look: "Cream Luxury",
    category: "FASHION",
    description: "Calm luxury with a stylist chat button.",
  },
  {
    id: "food",
    name: "Mama Tòkunbọ̀ Kitchen",
    look: "Quick Menu",
    category: "FOOD",
    description: "Menu with add-ons, delivery or pickup.",
  },
  {
    id: "beauty",
    name: "Dàn Beauty",
    look: "Blush Shelf",
    category: "BEAUTY",
    description: "Routine bundles, shade and length picker.",
  },
  {
    id: "gadgets",
    name: "Gidi Devices",
    look: "Tech Counter",
    category: "GADGETS",
    description: "New or UK used, storage options and warranty.",
  },
];

export const CATEGORIES: { id: Category; label: string }[] = [
  { id: "FASHION", label: "Fashion & bags" },
  { id: "FOOD", label: "Food & drinks" },
  { id: "BEAUTY", label: "Beauty & hair" },
  { id: "GADGETS", label: "Phones & gadgets" },
  { id: "OTHER", label: "Something else" },
];

export const templatesFor = (c: Category) => {
  const list = TEMPLATES.filter((t) => t.category === c);
  return list.length ? list : TEMPLATES.filter((t) => t.category === "FASHION");
};
