import { resolveTenant } from "@sabicart/core";
import { type NextRequest, NextResponse } from "next/server";

/** Sends store traffic (subdomains and custom domains) to the storefront routes under /s/[host]. */
export function proxy(req: NextRequest) {
  const tenant = resolveTenant(req.headers.get("host"), process.env.APP_ROOT_DOMAIN ?? "localhost:3000");
  if (!tenant) return NextResponse.next();
  const key = tenant.kind === "subdomain" ? tenant.slug : tenant.hostname;
  const url = req.nextUrl.clone();
  url.pathname = `/s/${encodeURIComponent(key)}${req.nextUrl.pathname === "/" ? "" : req.nextUrl.pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: [
    "/((?!api/|_next/|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:png|jpg|jpeg|webp|svg|ico|css|js)$).*)",
  ],
};
