import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fitAccent, GOOGLE_FONT, isPlainLook, type Look, tcOf } from "@/lib/look";
import type { ScPayload } from "./data";
import { rep } from "./patch-utils";
import { PATCHES } from "./templates";

const raw = new Map<string, Promise<string>>();
const patched = new Map<string, string>();

async function loadRaw(id: string): Promise<string> {
  try {
    return await readFile(path.join(process.cwd(), "public", "templates", id, "index.html"), "utf8");
  } catch {
    const app = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
    const r = await fetch(`${app}/templates/${id}/index.html`, { cache: "force-cache" });
    if (!r.ok) throw new Error(`Template ${id} not found`);
    return r.text();
  }
}

/** Template HTML with the sample brand removed and the store runtime wired in. Cached per template. */
async function template(id: string): Promise<string> {
  const hit = patched.get(id);
  if (hit) return hit;
  if (!raw.has(id)) raw.set(id, loadRaw(id));
  let h = await (raw.get(id) as Promise<string>);
  const patch = PATCHES[id];
  if (!patch) throw new Error(`No storefront adapter for template ${id}`);
  // Shared clean-up for every template.
  h = rep(h, /<div class="[a-z]+">KobaCart template preview[^<]*<\/div>\n?/, "", { optional: true });
  h = h
    .replace(/(["'`(])img\//g, `$1/templates/${id}/img/`)
    .replace(/\.\.\/\$\{f\}\/img\//g, "/templates/${f}/img/")
    .replace(/https:\/\/wa\.me\/2348160486223/g, "https://wa.me/%%WA%%")
    .replace(
      /<a class="(pow|scpow)" href="\/" target="_top">/g,
      '<a class="$1" href="%%APP%%" target="_blank" rel="noopener">',
    )
    .replace(/<a [^>]*>Track (?:my )?order<\/a>/g, "");
  h = rep(h, /<title>[^<]*<\/title>/, "<title>%%TITLE%%</title>");
  h = patch(h);
  patched.set(id, h);
  return h;
}

const esc = (s: string) =>
  s.replace(
    /[&<>"'`$\\]/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
        "`": "&#96;",
        $: "&#36;",
        "\\": "&#92;",
      })[c] ?? c,
  );

export async function renderStore(
  templateId: string,
  sc: ScPayload,
  meta: {
    title: string;
    description: string;
    image: string | null;
    url: string;
    app: string;
    product?: { price: number; currency: string } | null;
  },
  opts: { look?: Look; preview?: boolean; hideBadge?: boolean; trust?: unknown } = {},
): Promise<string> {
  const h = await template(templateId);
  const s = sc.store;
  const tokens: Record<string, string> = {
    NAME: esc(s.name),
    NAME_UP: esc(s.name.toLocaleUpperCase("en")),
    INITIALS: esc(
      s.name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0])
        .join("")
        .toUpperCase(),
    ),
    DESC: esc(s.desc || s.delivery || "Order online"),
    WA: s.wa ?? "0",
    APP: esc(meta.app),
    TITLE: esc(meta.title),
    PERKS: esc([s.delivery, s.pickup ? "Pickup available" : "", s.returns].filter(Boolean).join(" · ")),
    FOOT: esc([s.name, s.address, s.delivery, s.returns].filter(Boolean).join(" · ")),
  };
  const look = opts.look ?? {};
  const styled = opts.preview || !isPlainLook(look);
  const tc = tcOf(templateId);
  const payload = styled ? { ...sc, look, tc } : sc;
  // Brand colour and font are set on the server too, so the page doesn't flash the template's own colour first.
  let early = "";
  if (styled && look.acc) {
    const a = fitAccent(look.acc, tc).hex;
    early += `<style>:root{${tc.acc.map((v) => `${v}:${a}`).join(";")}}</style>`;
  }
  const font = styled ? tc.fonts.find((f) => f[0] === look.font && f[0] !== "own") : undefined;
  if (font && GOOGLE_FONT[font[2]])
    early += `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${GOOGLE_FONT[font[2]]}&display=swap"><style>h1,h2,h3,.logo,.brand,.brand b{font-family:"${font[2]}",Georgia,sans-serif!important}</style>`;
  const json = JSON.stringify(payload)
    .replace(/</g, "\\u003c")
    .replace(/\u2028|\u2029/g, "");
  const head = [
    `<meta name="description" content="${esc(meta.description)}">`,
    `<meta property="og:title" content="${esc(meta.title)}">`,
    `<meta property="og:description" content="${esc(meta.description)}">`,
    `<meta property="og:url" content="${esc(meta.url)}">`,
    meta.product
      ? `<meta property="og:type" content="product"><meta property="product:price:amount" content="${meta.product.price}"><meta property="product:price:currency" content="${esc(meta.product.currency)}">`
      : `<meta property="og:type" content="website">`,
    meta.image
      ? `<meta property="og:image" content="${esc(meta.image)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(meta.title)}"><meta name="twitter:image" content="${esc(meta.image)}">`
      : "",
    `<meta property="og:site_name" content="${esc(sc.store.name)}">`,
    `<meta name="twitter:card" content="${meta.image ? "summary_large_image" : "summary"}">`,
    `<link rel="canonical" href="${esc(meta.url)}">`,
    s.wa ? "" : `<style>a[href^="https://wa.me/0"]{display:none!important}</style>`,
    opts.hideBadge ? `<style>a.pow,a.scpow{display:none!important}</style>` : "",
    // "Ask the seller" WhatsApp links for buyers: free, opens the buyer's own WhatsApp.
    s.wa && !opts.preview
      ? `<script>window.SC_WA=${JSON.stringify(s.wa)}</script><script src="/templates/sc-ask.js?v=1" defer></script>`
      : "",
    `<script>window.SC=${json}</script>`,
    // Verified reviews and the Trusted seller badge (only real, checked data).
    opts.trust
      ? `<script>window.SC_APP=${JSON.stringify(meta.app)};window.SC_TRUST=${JSON.stringify(opts.trust).replace(/</g, "\\u003c").replace(/\$/g, "\\u0024")}</script><script src="/templates/sc-trust.js?v=1" defer></script>`
      : "",
    `<script src="/sc/store.js?v=5"></script>`,
    styled ? `${early}<script src="/sc/look.js?v=1" defer></script>` : "",
    opts.preview ? `<meta name="robots" content="noindex">` : "",
  ]
    .filter(Boolean)
    .join("\n");
  return h.replace(/%%(\w+)%%/g, (m, k: string) => tokens[k] ?? m).replace("</head>", `${head}\n</head>`);
}
