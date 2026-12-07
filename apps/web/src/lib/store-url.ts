/** Public address of a store. Uses subdomains once a real root domain is set, otherwise /s/<slug>. */
export function storeUrl(slug: string): string {
  const root = process.env.APP_ROOT_DOMAIN ?? "localhost:3000";
  const app = process.env.APP_URL ?? "http://localhost:3000";
  if (root.startsWith("localhost") || root.endsWith(".vercel.app"))
    return `${app.replace(/\/$/, "")}/s/${slug}`;
  return `https://${slug}.${root}`;
}

export const prettyUrl = (url: string) => url.replace(/^https?:\/\//, "");
