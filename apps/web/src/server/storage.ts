import "server-only";
import { createHash } from "node:crypto";
import { env } from "@/env";

/**
 * Image storage. Cloudinary now; R2 plugs in here later (STORAGE_DRIVER=r2) without touching pages.
 * Browsers upload straight to the provider with a short-lived signature, so large photos never pass through Vercel.
 */
export interface UploadTicket {
  provider: "CLOUDINARY";
  url: string;
  fields: Record<string, string>;
}

export const storageReady = () => {
  const e = env();
  return (
    e.STORAGE_DRIVER === "cloudinary" &&
    Boolean(e.CLOUDINARY_CLOUD_NAME && e.CLOUDINARY_API_KEY && e.CLOUDINARY_API_SECRET)
  );
};

export function uploadTicket(folder: string): UploadTicket {
  const e = env();
  if (!storageReady()) throw new Error("Image uploads aren't set up yet (Cloudinary keys missing)");
  const timestamp = String(Math.floor(Date.now() / 1000));
  const params: Record<string, string> = { folder, timestamp };
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  const signature = createHash("sha1")
    .update(toSign + e.CLOUDINARY_API_SECRET)
    .digest("hex");
  return {
    provider: "CLOUDINARY",
    url: `https://api.cloudinary.com/v1_1/${e.CLOUDINARY_CLOUD_NAME}/image/upload`,
    fields: { ...params, api_key: e.CLOUDINARY_API_KEY ?? "", signature },
  };
}

/** Only accept image URLs from our own Cloudinary account. */
export function isOurImage(url: string): boolean {
  const name = env().CLOUDINARY_CLOUD_NAME;
  if (/^\/templates\/[a-z]+\/img\/[a-z0-9-]+\.webp$/.test(url)) return true; // KobaCart demo photos
  return Boolean(name) && url.startsWith(`https://res.cloudinary.com/${name}/image/upload/`);
}

/** Resized, auto-format URL for display. */
export function imageUrl(url: string, width: number): string {
  return url.includes("/image/upload/")
    ? url.replace("/image/upload/", `/image/upload/f_auto,q_auto,c_limit,w_${width}/`)
    : url;
}

/**
 * Copy a photo from a web link into our storage (used by product imports). Cloudinary fetches the
 * link itself, so the file never passes through our servers. Returns null when the link can't be read.
 */
export async function copyRemoteImage(
  remoteUrl: string,
  folder: string,
): Promise<{ url: string; key: string; width: number | null; height: number | null } | null> {
  if (!storageReady() || !/^https?:\/\//i.test(remoteUrl)) return null;
  const e = env();
  const timestamp = String(Math.floor(Date.now() / 1000));
  const params: Record<string, string> = { folder, timestamp };
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  const signature = createHash("sha1")
    .update(toSign + e.CLOUDINARY_API_SECRET)
    .digest("hex");
  const body = new URLSearchParams({
    ...params,
    file: remoteUrl,
    api_key: e.CLOUDINARY_API_KEY ?? "",
    signature,
  });
  try {
    const r = await fetch(`https://api.cloudinary.com/v1_1/${e.CLOUDINARY_CLOUD_NAME}/image/upload`, {
      method: "POST",
      body,
      signal: AbortSignal.timeout(20_000),
    });
    if (!r.ok) return null;
    const j = (await r.json()) as {
      secure_url?: string;
      public_id?: string;
      width?: number;
      height?: number;
    };
    if (!j.secure_url || !j.public_id || !isOurImage(j.secure_url)) return null;
    return { url: j.secure_url, key: j.public_id, width: j.width ?? null, height: j.height ?? null };
  } catch {
    return null;
  }
}
