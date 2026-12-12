import { resolveTenant } from "@sabicart/core";
import { readLook, TC } from "@/lib/look";
import { loadStorefront, toPayload } from "@/server/storefront/data";
import { renderStore } from "@/server/storefront/render";

export const dynamic = "force-dynamic";

const notFound = () =>
  new Response(
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Store not found</title><body style="font:16px system-ui;display:grid;place-items:center;min-height:90vh;text-align:center;color:#14161A"><div><h1 style="font-size:24px">This store isn\'t available</h1><p style="color:#6B7280">Check the link, or ask the seller for their store address.</p></div>',
    { status: 404, headers: { "content-type": "text/html; charset=utf-8" } },
  );

export async function GET(req: Request, ctx: { params: Promise<{ host: string; path?: string[] }> }) {
  const { host, path = [] } = await ctx.params;
  const key = decodeURIComponent(host).toLowerCase();
  const store = await loadStorefront(key);
  if (!store) return notFound();

  const url = new URL(req.url);
  const reqHost = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const viaDomain = Boolean(resolveTenant(reqHost, process.env.APP_ROOT_DOMAIN ?? "localhost:3000"));
  const base = viaDomain ? "" : `/s/${store.slug}`;
  const open = path[0] === "p" && path[1] ? decodeURIComponent(path[1]) : null;
  // /w/<product>: the store with that product in a quick-buy drawer on top (links shared on social apps).
  const wId = path[0] === "w" && path[1] ? decodeURIComponent(path[1]) : null;
  const { channels, planOfOwner } = await import("@/server/payments");
  const { getFeatures } = await import("@/server/billing");
  const sc = toPayload(store, base, open, {
    ...channels(store.paymentSetting, await planOfOwner(store.ownerId)),
    protect: (await getFeatures()).protect === "live",
  });
  const origin = `${url.protocol}//${reqHost ?? url.host}`;
  if (wId && sc.products.some((p) => p.id === wId)) sc.w = wId;
  const product = sc.open
    ? sc.products.find((p) => p.id === sc.open)
    : sc.w
      ? sc.products.find((p) => p.id === sc.w)
      : null;
  const firstImg = (sc.products.find((p) => p.img.length)?.img[0] ?? store.logoUrl) || null;
  const cl = (u: string | null | undefined) =>
    !u
      ? null
      : u.includes("/image/upload/")
        ? u.replace("/image/upload/", "/image/upload/f_jpg,q_auto,c_fill,w_1200,h_630/")
        : u.startsWith("/templates/")
          ? `${origin}/api/og?src=${encodeURIComponent(u)}`
          : u.startsWith("/")
            ? `${origin}${u}`
            : u;

  // Dashboard preview: ?cz=1, optionally with another template to try (?tpl=…). Never cached.
  const preview = url.searchParams.get("cz") === "1";
  const tryTpl = url.searchParams.get("tpl");
  const templateId = preview && tryTpl && TC[tryTpl] ? tryTpl : store.templateId;
  const look = readLook(store.theme);
  const { planFor } = await import("@/server/plan");
  const { badgeHidden } = await import("@/server/billing");
  const hideBadge = await badgeHidden(store.id, await planFor(store.ownerId));
  const html = await renderStore(
    templateId,
    sc,
    {
      title: product ? `${product.n} · ${store.name}` : store.name,
      description: product
        ? [
            new Intl.NumberFormat(sc.store.locale, {
              style: "currency",
              currency: sc.store.currency,
              maximumFractionDigits: 0,
            }).format(product.p),
            product.sum,
          ]
            .filter(Boolean)
            .join(" · ")
        : [
            store.description || `Shop ${store.name} online.`,
            sc.store.delivery,
            sc.store.pickup ? "Pickup available" : "",
          ]
            .filter(Boolean)
            .join(" · "),
      image: product
        ? look.cover && look.cover !== "classic"
          ? `${origin}/api/og/product?s=${encodeURIComponent(store.slug)}&p=${encodeURIComponent(product.id)}&v=${store.updatedAt.getTime().toString(36)}`
          : cl(product.img[0] ?? firstImg)
        : `${origin}/api/og/store?s=${encodeURIComponent(store.slug)}&v=${store.updatedAt.getTime().toString(36)}`,
      product: product ? { price: product.p, currency: sc.store.currency } : null,
      url: `${origin}${base}${product ? `/${sc.w ? "w" : "p"}/${encodeURIComponent(product.id)}` : ""}`,
      app: (process.env.APP_URL ?? origin).replace(/\/$/, ""),
    },
    { look, preview, hideBadge, trust: await (await import("@/server/trust")).storeTrust(store.id) },
  );
  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": preview
        ? "private, no-store"
        : "public, max-age=0, s-maxage=30, stale-while-revalidate=300",
    },
  });
}
