/**
 * Public address of a store.
 * - Path links (www.kobacart.com/s/<slug>) by default, so stores work without wildcard DNS.
 * - Subdomains (<slug>.kobacart.com) once STORE_SUBDOMAINS=1 is set in Vercel and *.kobacart.com is connected.
 */
export function storeUrl(slug: string): string {
  const root = process.env.APP_ROOT_DOMAIN ?? "localhost:3000";
  const app = process.env.APP_URL ?? "http://localhost:3000";
  const sub =
    process.env.STORE_SUBDOMAINS === "1" && !root.startsWith("localhost") && !root.endsWith(".vercel.app");
  return sub ? `https://${slug}.${root}` : `${app.replace(/\/$/, "")}/s/${slug}`;
}

export const prettyUrl = (url: string) => url.replace(/^https?:\/\//, "");
