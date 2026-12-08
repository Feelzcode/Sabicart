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
  if (/^\/templates\/[a-z]+\/img\/[a-z0-9-]+\.webp$/.test(url)) return true; // SabiCart demo photos
  return Boolean(name) && url.startsWith(`https://res.cloudinary.com/${name}/image/upload/`);
}

/** Resized, auto-format URL for display. */
export function imageUrl(url: string, width: number): string {
  return url.includes("/image/upload/")
    ? url.replace("/image/upload/", `/image/upload/f_auto,q_auto,c_limit,w_${width}/`)
    : url;
}
