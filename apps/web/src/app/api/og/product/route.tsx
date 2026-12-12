import { ImageResponse } from "next/og";
import { coverFonts, renderCover } from "@/server/og/cover";
import { coverFor, loadCoverStore } from "@/server/og/cover-data";
import { asJpeg } from "@/server/og/jpeg";

export const runtime = "nodejs";

/** GET /api/og/product?s=<store>&p=<product>: a product's link preview in the store's share cover style. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const s = await loadCoverStore(u.searchParams.get("s") ?? "");
  const p = s?.products.find((x) => x.slug === u.searchParams.get("p"));
  if (!s || !p) return new Response("Not found", { status: 404 });
  const cv = coverFor(s, null);
  if (cv.style === "classic") return new Response("No cover", { status: 404 });
  const imgs = p.images.map((i) => i.url);
  const input = {
    ...cv.input,
    name: p.name,
    mark: s.name,
    tag: `${cv.money(p.price)} · ${s.name}`,
    chips: cv.input.chips,
    own: false,
    photo: imgs[0] ? { src: imgs[0], fx: 50, fy: 20 } : cv.input.photo,
    prods: imgs
      .slice(0, 3)
      .map((src) => ({ src, n: p.name, p: cv.money(p.price) }))
      .slice(0, cv.style === "cards" ? 1 : 3),
  };
  const fonts = await coverFonts();
  return asJpeg(
    new ImageResponse(await renderCover(cv.style, input, u.origin, cv.opt, fonts.length > 0), {
      width: 1200,
      height: 630,
      ...(fonts.length ? { fonts } : {}),
      headers: { "cache-control": "public, max-age=3600, s-maxage=86400" },
    }),
    { "cache-control": "public, max-age=3600, s-maxage=86400" },
  );
}
