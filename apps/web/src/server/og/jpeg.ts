import "server-only";
import sharp from "sharp";

/**
 * Link-preview pictures as JPEG. The covers render as PNG at about 400 KB, and WhatsApp drops
 * preview pictures much over 300 KB; as JPEG they are a fraction of that and look the same.
 */
export async function asJpeg(png: Response, headers: Record<string, string>): Promise<Response> {
  if (!png.ok) return png;
  const buf = Buffer.from(await png.arrayBuffer());
  const jpg = await sharp(buf)
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();
  return new Response(new Uint8Array(jpg), { headers: { "content-type": "image/jpeg", ...headers } });
}
