/**
 * Public addresses of a store.
 * - storeUrl: www.kobacart.com/s/<slug>. Always works, so it's the main link everywhere.
 * - subdomainUrl: <slug>.kobacart.com. Shown to sellers as a second, shorter link once an admin
 *   turns store subdomains on in Site settings (after *.kobacart.com is connected in Vercel).
 */
export function storeUrl(slug: string): string {
  const app = process.env.APP_URL ?? "http://localhost:3000";
  return `${app.replace(/\/$/, "")}/s/${slug}`;
}

/** The short subdomain link, or null when the root domain can't have subdomains (localhost, vercel.app). */
export function subdomainUrl(slug: string): string | null {
  const root = process.env.APP_ROOT_DOMAIN ?? "localhost:3000";
  if (root.startsWith("localhost") || root.endsWith(".vercel.app")) return null;
  return `https://${slug}.${root}`;
}

export const prettyUrl = (url: string) => url.replace(/^https?:\/\//, "");
