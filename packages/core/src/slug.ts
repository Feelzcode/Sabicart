const RESERVED = new Set([
  "www",
  "app",
  "api",
  "admin",
  "dashboard",
  "login",
  "signup",
  "help",
  "support",
  "mail",
  "email",
  "status",
  "blog",
  "docs",
  "static",
  "assets",
  "cdn",
  "store",
  "stores",
  "shop",
  "sabicart",
  "sabihustle",
]);

/** "Àṣà Atelier!" → "asa-atelier" */
export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
}

export function validateStoreSlug(slug: string): string | null {
  if (slug.length < 3) return "Use at least 3 letters or numbers";
  if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(slug)) return "Use letters, numbers and dashes only";
  if (RESERVED.has(slug)) return "That name is reserved. Try another";
  return null;
}

/** Stable key for a variant: { Size: "M", Colour: "Red" } → "colour=red|size=m" */
export function variantKey(options: Record<string, string>): string {
  return Object.entries(options)
    .map(([k, v]) => `${slugify(k)}=${slugify(v)}`)
    .sort()
    .join("|");
}
