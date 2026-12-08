/**
 * Shrinks a phone photo before upload so it stays sharp on every screen
 * but takes a fraction of the space. Longest side is capped at 2000px
 * (enough for 3x phone screens, retina desktops and close-up zoom) and saved
 * at 85% quality, which looks the same as the original to the eye.
 * Photos already small enough, animated GIFs, and anything the browser
 * can't read are uploaded untouched.
 */
const MAX = 2000;
const QUALITY = 0.85;

export async function shrinkImage(file: File): Promise<File> {
  if (file.type === "image/gif" || file.type === "image/svg+xml") return file;
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }
  const scale = Math.min(1, MAX / Math.max(bmp.width, bmp.height));
  if (scale === 1 && file.size < 700 * 1024) {
    bmp.close();
    return file;
  }
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bmp.close();
    return file;
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();

  // Keep see-through backgrounds (cut-out product shots) as PNG.
  const keepAlpha = file.type !== "image/jpeg" && hasTransparency(ctx, w, h);
  const type = keepAlpha ? "image/png" : "image/jpeg";
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, type, QUALITY));
  if (!blob || blob.size >= file.size) return file;
  const name = file.name.replace(/\.[^.]+$/, "") + (keepAlpha ? ".png" : ".jpg");
  return new File([blob], name, { type, lastModified: file.lastModified });
}

function hasTransparency(ctx: CanvasRenderingContext2D, w: number, h: number): boolean {
  const { data } = ctx.getImageData(0, 0, w, h);
  for (let i = 3; i < data.length; i += 4 * 16) if ((data[i] ?? 255) < 250) return true;
  return false;
}
