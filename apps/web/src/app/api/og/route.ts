import sharp from "sharp";

export const runtime = "nodejs";

/**
 * GET /api/og?src=/templates/<t>/img/<name>.webp
 * Link previews need a JPG at 1200×630: WhatsApp and some apps don't show WebP previews.
 * Cloudinary photos are converted by Cloudinary itself; this covers KobaCart's own demo photos.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const src = url.searchParams.get("src") ?? "";
  if (!/^\/templates\/[a-z]+\/img\/[a-z0-9-]+\.webp$/.test(src))
    return new Response("Not found", { status: 404 });
  const r = await fetch(new URL(src, url.origin));
  if (!r.ok) return new Response("Not found", { status: 404 });
  const w = Math.min(1200, Math.max(200, Number(url.searchParams.get("w")) || 1200));
  const h = Math.min(1200, Math.max(200, Number(url.searchParams.get("h")) || 630));
  const jpg = await sharp(Buffer.from(await r.arrayBuffer()))
    .resize(w, h, { fit: "cover", position: "attention" })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();
  return new Response(new Uint8Array(jpg), {
    headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=31536000, immutable" },
  });
}
