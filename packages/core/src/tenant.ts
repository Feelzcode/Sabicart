/**
 * Works out which store a request is for.
 * - asa-atelier.kobacart.com → { kind: "subdomain", slug: "asa-atelier" }
 * - shop.asaatelier.com     → { kind: "custom", hostname: "shop.asaatelier.com" }
 * - kobacart.com / www / app → null (marketing site and dashboard)
 */
export type Tenant = { kind: "subdomain"; slug: string } | { kind: "custom"; hostname: string } | null;

const PLATFORM_SUBDOMAINS = new Set(["www", "app", "api"]);

export function resolveTenant(host: string | null, rootDomain: string): Tenant {
  if (!host) return null;
  const h = host.toLowerCase().replace(/\.$/, "");
  const root = rootDomain.toLowerCase();
  if (h === root) return null;
  if (h.endsWith(`.${root}`)) {
    const sub = h.slice(0, -(root.length + 1));
    if (!sub || sub.includes(".") || PLATFORM_SUBDOMAINS.has(sub)) return null;
    return { kind: "subdomain", slug: sub };
  }
  // Vercel preview URLs and localhost are the platform itself.
  if (h.endsWith(".vercel.app") || h.startsWith("localhost") || h.startsWith("127.0.0.1")) return null;
  return { kind: "custom", hostname: h.replace(/:\d+$/, "") };
}
