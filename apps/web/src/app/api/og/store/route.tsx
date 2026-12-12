import { ImageResponse } from "next/og";
import sharp from "sharp";
import { getDb } from "@/server/db";
import { coverFonts, renderCover } from "@/server/og/cover";
import { coverFor, loadCoverStore, readDraft } from "@/server/og/cover-data";
import { asJpeg } from "@/server/og/jpeg";

export const runtime = "nodejs";

type Look = { bg: string; fg: string; mut: string; acc: string; accFg: string; banner?: string };
const DEFAULT: Look = { bg: "#F7F6F2", fg: "#14161A", mut: "#5B5F66", acc: "#10B981", accFg: "#FFFFFF" };

/** Each template's hero colours, so the preview looks like the store itself. */
const LOOK: Record<
  string,
  { bg: string; fg: string; mut: string; acc: string; accFg: string; banner?: string }
> = {
  starter: { bg: "#F7F6F2", fg: "#14161A", mut: "#5B5F66", acc: "#10B981", accFg: "#FFFFFF" },
  atelier: { bg: "#D6B48A", fg: "#1B1712", mut: "#4A3B2A", acc: "#B4472A", accFg: "#FFFFFF" },
  jewellery: { bg: "#0B0B0B", fg: "#F4EDE1", mut: "#B9AE9C", acc: "#C9A15D", accFg: "#0B0B0B" },
  luxe: { bg: "#F3EDE4", fg: "#2A2520", mut: "#6E6356", acc: "#8A7560", accFg: "#FFFFFF" },
  boutique: { bg: "#FFFFFF", fg: "#111111", mut: "#555555", acc: "#8FA88A", accFg: "#FFFFFF" },
  resort: {
    bg: "#F4EEE5",
    fg: "#151515",
    mut: "#5E574E",
    acc: "#151515",
    accFg: "#FFFFFF",
    banner: "/templates/resort/img/banner.webp",
  },
  streetwear: {
    bg: "#0E1116",
    fg: "#FFFFFF",
    mut: "#A7B0BD",
    acc: "#1FD17A",
    accFg: "#0E1116",
    banner: "/templates/streetwear/img/hoodie.webp",
  },
  beauty: { bg: "#FBF4F1", fg: "#2B1B22", mut: "#6B5560", acc: "#B04A6E", accFg: "#FFFFFF" },
  gadgets: { bg: "#EEF1F5", fg: "#0F172A", mut: "#475569", acc: "#1769E8", accFg: "#FFFFFF" },
  food: { bg: "#17120F", fg: "#FFF7EE", mut: "#C9B8A6", acc: "#E8492C", accFg: "#FFFFFF" },
};

/** The hero photo as an inline JPG, cropped for the right half of the card. */
async function photo(origin: string, url: string | null | undefined): Promise<string | null> {
  if (!url) return null;
  try {
    const src = url.startsWith("/templates/") ? `${origin}${url}` : url.startsWith("https://") ? url : null;
    if (!src) return null;
    const r = await fetch(src);
    if (!r.ok) return null;
    const jpg = await sharp(Buffer.from(await r.arrayBuffer()))
      .resize(540, 630, { fit: "cover", position: "attention" })
      .jpeg({ quality: 82 })
      .toBuffer();
    return `data:image/jpeg;base64,${jpg.toString("base64")}`;
  } catch {
    return null;
  }
}

/** GET /api/og/store?s=<slug>: the link preview for a store's home page, in the style of its template's hero. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const slug = u.searchParams.get("s") ?? "";
  // Share covers (Customise store → Links). Stores that haven't picked one keep the classic card below.
  const draft = readDraft(u.searchParams.get("d"));
  const cs = await loadCoverStore(slug);
  if (!cs) return new Response("Not found", { status: 404 });
  const n = u.searchParams.get("n");
  const cv = coverFor(cs, draft, n == null ? undefined : Math.max(0, Math.min(3, Number(n) || 0)));
  if (cv.style !== "classic") {
    const fonts = await coverFonts();
    return asJpeg(
      new ImageResponse(await renderCover(cv.style, cv.input, u.origin, cv.opt, fonts.length > 0), {
        width: 1200,
        height: 630,
        ...(fonts.length ? { fonts } : {}),
        headers: { "cache-control": draft ? "private, no-store" : "public, max-age=3600, s-maxage=86400" },
      }),
      { "cache-control": draft ? "private, no-store" : "public, max-age=3600, s-maxage=86400" },
    );
  }
  const store = await getDb().store.findFirst({
    where: { slug, status: "ACTIVE" },
    select: {
      name: true,
      description: true,
      templateId: true,
      logoUrl: true,
      products: {
        where: { status: "ACTIVE", images: { some: {} } },
        orderBy: [{ position: "asc" }, { createdAt: "desc" }],
        take: 1,
        select: { images: { orderBy: { position: "asc" }, take: 1, select: { url: true } } },
      },
    },
  });
  if (!store) return new Response("Not found", { status: 404 });
  const look = LOOK[store.templateId] ?? DEFAULT;
  const img = await photo(u.origin, look.banner ?? store.products[0]?.images[0]?.url);
  const desc = (store.description ?? "").slice(0, 110);
  return asJpeg(
    new ImageResponse(
      <div style={{ width: "100%", height: "100%", display: "flex", background: look.bg }}>
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            padding: "0 64px",
          }}
        >
          <div style={{ fontSize: 22, letterSpacing: 4, color: look.acc, marginBottom: 18 }}>
            NEW IN · SHOP ONLINE
          </div>
          <div
            style={{
              fontSize: store.name.length > 18 ? 64 : 80,
              lineHeight: 1.05,
              color: look.fg,
              letterSpacing: -2,
            }}
          >
            {store.name}
          </div>
          {desc ? (
            <div style={{ fontSize: 28, lineHeight: 1.35, color: look.mut, marginTop: 22 }}>{desc}</div>
          ) : null}
          <div style={{ display: "flex", marginTop: 36 }}>
            <div
              style={{
                background: look.acc,
                color: look.accFg,
                fontSize: 26,
                padding: "16px 34px",
                borderRadius: 999,
              }}
            >
              Shop now
            </div>
          </div>
        </div>
        {img ? (
          // biome-ignore lint/performance/noImgElement: rendered to an image, not a page
          <img src={img} width={540} height={630} style={{ objectFit: "cover" }} alt="" />
        ) : null}
      </div>,
      {
        width: 1200,
        height: 630,
        headers: { "cache-control": draft ? "private, no-store" : "public, max-age=3600, s-maxage=86400" },
      },
    ),
    { "cache-control": draft ? "private, no-store" : "public, max-age=3600, s-maxage=86400" },
  );
}
