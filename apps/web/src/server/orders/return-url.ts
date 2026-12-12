import "server-only";

/**
 * Where Paystack sends the buyer back: the same store address they're shopping on, and the /w/
 * product link when they bought from one. Only paths on this host are accepted, so this can
 * never send a buyer to another site.
 */
export function returnTo(req: Request, slug: string, back: unknown): string {
  const url = new URL(req.url);
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? url.host;
  const proto = req.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  const path =
    typeof back === "string" && /^(\/s\/[a-z0-9-]+)?(\/w\/[a-z0-9-]+)?$/.test(back) ? back : `/s/${slug}`;
  return `${proto}://${host}${path || "/"}`;
}
