import { z } from "zod";

/**
 * "Customise store" settings, saved in Store.theme.
 * Every field is optional: anything missing means "as the template was designed".
 */
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const short = (n: number) => z.string().trim().max(n);

export const LookSchema = z.object({
  acc: hex.nullable().optional(),
  font: z.enum(["own", "ser", "cls", "mod", "cln", "bold", "fr", "gro"]).optional(),
  corners: z.enum(["soft", "sharp"]).optional(),
  bstyle: z.enum(["own", "overlay", "fade", "panel"]).optional(),
  hero: z
    .object({
      img: z.string().max(600).nullable().optional(),
      fx: z.number().min(0).max(100).optional(),
      fy: z.number().min(0).max(100).optional(),
      h: short(40).optional(),
      cta: short(18).optional(),
    })
    .optional(),
  ann: z.object({ on: z.boolean(), t: short(80) }).optional(),
  trust: z.partialRecord(z.enum(["del", "pick", "ret", "war", "pay"]), z.boolean()).optional(),
  warT: short(40).optional(),
  hide: z.record(z.string().max(20), z.boolean()).optional(),
  links: z
    .object({ ig: short(60).optional(), tt: short(60).optional(), fb: short(120).optional() })
    .optional(),
  cover: z
    .enum(["classic", "collage", "cards", "curve", "bold", "diagonal", "framed", "editorial"])
    .optional(),
  /** Pro templates: Spotlight (default), Boutique or Express layout. */
  pstyle: z.enum(["spotlight", "boutique", "express"]).optional(),
  covx: z
    .partialRecord(
      z.enum(["collage", "cards", "curve", "bold", "diagonal", "framed", "editorial"]),
      z.object({
        bg: hex.optional(),
        fg: hex.optional(),
        ac: hex.optional(),
        sh: hex.optional(),
        al: z.enum(["l", "c"]).optional(),
        w: z.enum(["compact", "wide"]).optional(),
        hide: z.partialRecord(z.enum(["logo", "kind", "tag", "chips", "addr"]), z.boolean()).optional(),
      }),
    )
    .optional(),
});
export type Look = z.infer<typeof LookSchema>;

export function readLook(v: unknown): Look {
  const p = LookSchema.safeParse(v ?? {});
  return p.success ? p.data : {};
}

/** True when nothing has been customised, so the storefront is served exactly as designed. */
export const isPlainLook = (l: Look) => Object.keys(l).length === 0;

export type Tc = {
  acc: string[];
  own: string;
  bg: string;
  dark?: boolean;
  shape?: "tall" | "round" | "rect" | "full" | "wide" | null;
  hl: number;
  head: boolean;
  sub: boolean;
  faint?: boolean;
  tag?: string;
  trust?: string;
  ann?: string;
  secs: [string, string][];
  imgs: string[];
  hero?: { h: string; m: string; t?: string };
  fonts: [string, string, string][];
  /** Pro templates: three layout styles, chosen in Customise. */
  pro?: boolean;
};

const T0 = { hl: 40, head: true, sub: true, secs: [] as [string, string][], imgs: [] as string[] };
/** What each template supports, from the template test (all 10 checked on phone and desktop). */
const PRO = {
  ...T0,
  acc: ["--ac"],
  bg: "#0d0f13",
  dark: true,
  shape: null,
  head: false,
  sub: false,
  pro: true,
  fonts: [
    ["own", "Original", "Manrope"],
    ["ser", "Editorial", "Fraunces"],
    ["fr", "Friendly", "Plus Jakarta Sans"],
  ] as [string, string, string][],
};
export const TC: Record<string, Tc> = {
  "pro-fashion": { ...PRO, own: "#ffa51f" },
  "pro-cakes": { ...PRO, own: "#fdba74" },
  atelier: {
    ...T0,
    acc: ["--cta"],
    own: "#B4472A",
    bg: "#F6F1EA",
    shape: "tall",
    hl: 28,
    trust: ".facts",
    hero: { h: "section.hero", m: ".ph", t: ".tx" },
    imgs: ["ankara-two-piece", "wrap-midi", "bubu", "senator"],
    fonts: [
      ["own", "Original", "Jost"],
      ["ser", "Editorial", "Fraunces"],
      ["cls", "Classic", "Cormorant Garamond"],
    ],
  },
  beauty: {
    ...T0,
    acc: ["--rose", "--roseD"],
    own: "#A8506A",
    bg: "#FBF6F3",
    shape: "tall",
    ann: ".ann",
    hero: { h: "section.hero", m: ".hi" },
    imgs: ["model", "shea", "routine-set", "perfume"],
    fonts: [
      ["own", "Original", "Gloock"],
      ["ser", "Editorial", "Fraunces"],
      ["mod", "Modern", "Plus Jakarta Sans"],
    ],
  },
  gadgets: {
    ...T0,
    acc: ["--blue", "--blueD"],
    own: "#1769E8",
    bg: "#F5F6F8",
    shape: "tall",
    trust: ".trust",
    secs: [[".cats", "Shop by category"]],
    hero: { h: ".hcard", m: ".ph", t: ".tx" },
    imgs: ["laptop", "phone", "watch", "buds-white"],
    fonts: [
      ["own", "Original", "Space Grotesk"],
      ["cln", "Clean", "Inter"],
      ["bold", "Bold", "Archivo"],
    ],
  },
  food: {
    ...T0,
    acc: ["--red", "--redD"],
    own: "#E4472B",
    bg: "#141210",
    dark: true,
    shape: "round",
    trust: ".facts",
    imgs: ["jollof", "fried-rice", "egusi", "suya"],
    fonts: [
      ["own", "Original", "Fraunces"],
      ["bold", "Bold", "Archivo"],
      ["fr", "Friendly", "Plus Jakarta Sans"],
    ],
  },
  jewellery: {
    ...T0,
    acc: ["--gold", "--goldh"],
    own: "#C9A56A",
    bg: "#0B0B0B",
    dark: true,
    shape: "rect",
    trust: ".perks",
    secs: [[".tiles", "Shop by category"]],
    hero: { h: "section.hero", m: ".himg" },
    imgs: ["layered-chains", "tennis-bracelet", "emerald-pendant", "solitaire-ring"],
    fonts: [
      ["own", "Original", "Cormorant Garamond"],
      ["mod", "Modern", "Jost"],
      ["ser", "Editorial", "Fraunces"],
    ],
  },
  boutique: {
    ...T0,
    acc: ["--sage", "--sageD"],
    own: "#8FA88A",
    bg: "#FFFFFF",
    head: false,
    shape: null,
    fonts: [
      ["own", "Original", "Inter"],
      ["ser", "Editorial", "Fraunces"],
      ["bold", "Bold", "Archivo"],
    ],
  },
  streetwear: {
    ...T0,
    acc: ["--go", "--goD"],
    own: "#1FD17A",
    bg: "#0B0D10",
    dark: true,
    shape: "full",
    hl: 24,
    ann: ".tick",
    secs: [[".look", "Lookbook"]],
    hero: { h: "section.hero", m: ":scope > img", t: ".wrap" },
    imgs: ["hoodie", "puffer", "tracksuit", "tee"],
    fonts: [
      ["own", "Original", "Archivo"],
      ["gro", "Grotesk", "Space Grotesk"],
      ["ser", "Editorial", "Fraunces"],
    ],
  },
  resort: {
    ...T0,
    acc: ["--gold"],
    own: "#B08D57",
    bg: "#F3EDE3",
    shape: "wide",
    faint: true,
    trust: ".facts",
    secs: [[".tiles", "Category tiles"]],
    hero: { h: "section.ban", m: ":scope > img", t: ".tx" },
    imgs: ["banner", "resort-dress", "linen-suit", "tiered-midi"],
    fonts: [
      ["own", "Original", "Albert Sans"],
      ["cls", "Classic", "Cormorant Garamond"],
      ["ser", "Editorial", "Fraunces"],
    ],
  },
  luxe: {
    ...T0,
    acc: ["--gold", "--goldh"],
    own: "#8A7660",
    bg: "#F6F0E6",
    shape: "rect",
    trust: ".perks",
    secs: [[".tiles", "Shop by category"]],
    hero: { h: "section.hero", m: ".himg" },
    imgs: ["taupe-bag", "gold-watch", "coin-necklace", "amber-perfume"],
    fonts: [
      ["own", "Original", "Cormorant Garamond"],
      ["mod", "Modern", "Jost"],
      ["ser", "Editorial", "Fraunces"],
    ],
  },
  starter: {
    ...T0,
    acc: ["--em", "--emh", "--emd"],
    own: "#10B981",
    bg: "#FAFAF7",
    head: false,
    sub: false,
    shape: null,
    trust: ".trust",
    tag: ".mtag p, header .wrap > p",
    fonts: [
      ["own", "Original", "Plus Jakarta Sans"],
      ["ser", "Editorial", "Fraunces"],
      ["bold", "Bold", "Archivo"],
    ],
  },
};
export const tcOf = (id: string): Tc => (TC[id] ?? TC.starter) as Tc;

export const GOOGLE_FONT: Record<string, string> = {
  Fraunces: "Fraunces:wght@500;600;700",
  Archivo: "Archivo:wght@700;800",
  Jost: "Jost:wght@400;500;600",
  "Cormorant Garamond": "Cormorant+Garamond:wght@500;600",
  "Space Grotesk": "Space+Grotesk:wght@500;600;700",
  "Plus Jakarta Sans": "Plus+Jakarta+Sans:wght@600;700;800",
  Inter: "Inter:wght@500;600;700",
};

/* ---- colour helpers, shared with the storefront script ---- */
const rgb = (h: string) => [0, 2, 4].map((i) => Number.parseInt(h.replace("#", "").substr(i, 2), 16));
const toHex = (c: number[]) =>
  `#${c
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
const lum = (h: string) => {
  const c = rgb(h).map((v) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (c[0] ?? 0) + 0.7152 * (c[1] ?? 0) + 0.0722 * (c[2] ?? 0);
};
export const contrast = (a: string, b: string) => {
  const x = lum(a);
  const y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
/** The seller's colour, nudged so it shows on the template's background (lighter on dark templates). */
export function fitAccent(acc: string, tc: Tc): { hex: string; adjusted: boolean } {
  let hx = acc;
  let k = 0;
  const need = tc.dark ? 4.5 : 3;
  while (contrast(hx, tc.bg) < need && k < 40) {
    const c = rgb(hx);
    hx = toHex(tc.dark ? c.map((v) => v + (255 - v) * 0.12) : c.map((v) => v * 0.9));
    k++;
  }
  return { hex: hx, adjusted: k > 0 };
}

/* ---- share covers ---- */
export const COVERS = [
  ["classic", "Classic"],
  ["collage", "Collage"],
  ["cards", "Product cards"],
  ["curve", "Soft curve"],
  ["bold", "Bold"],
  ["diagonal", "Diagonal"],
  ["framed", "Framed"],
  ["editorial", "Editorial"],
] as const;
export type CoverId = (typeof COVERS)[number][0];
export type StyleId = Exclude<CoverId, "classic">;
export type CoverOpt = NonNullable<NonNullable<Look["covx"]>["collage"]>;
/** The style each template suggests. */
export const COVER_FOR: Record<string, StyleId> = {
  atelier: "editorial",
  beauty: "curve",
  gadgets: "diagonal",
  food: "cards",
  jewellery: "framed",
  boutique: "collage",
  streetwear: "diagonal",
  resort: "editorial",
  luxe: "framed",
  starter: "cards",
};
export const KIND_LABEL: Record<string, string> = {
  FASHION: "Fashion",
  FOOD: "Fresh meals",
  BEAUTY: "Beauty & skincare",
  GADGETS: "Gadgets",
  OTHER: "Online store",
};
/** Starter gets Classic, Collage and the template's suggested style; the rest are Growth. */
export const coverFree = (c: CoverId, tpl: string) =>
  c === "classic" || c === "collage" || c === COVER_FOR[tpl];

export const mixHex = (a: string, b: string, k: number) =>
  toHex(rgb(a).map((v, i) => v * k + (rgb(b)[i] ?? 0) * (1 - k)));
const darken = (h: string, f: number) => toHex(rgb(h).map((v) => v * f));
export const textOn = (bg: string) =>
  contrast("#FFFFFF", bg) >= contrast("#141414", bg) ? "#FFFFFF" : "#141414";

/** The brand colours a cover is built from. */
export function coverBase(acc: string) {
  let D = acc;
  for (let k = 0; contrast(D, "#FFFFFF") < 5 && k < 40; k++) D = darken(D, 0.9);
  const N = mixHex(D, "#0A0A0B", 0.35);
  let G = acc;
  for (let k = 0; contrast(G, N) < 4.5 && k < 40; k++) G = toHex(rgb(G).map((v) => v + (255 - v) * 0.12));
  return { A: acc, D, N, G, tint: mixHex(acc, "#FFFFFF", 0.13), cream: mixHex(acc, "#FBF8F3", 0.06) };
}
export type CoverBase = ReturnType<typeof coverBase>;

/** Final colours for one cover: the seller's overrides, or readable defaults. */
export function coverColours(st: StyleId, b: CoverBase, o: CoverOpt = {}) {
  const dark = darken(b.D, 0.55);
  const ink = darken(b.D, 0.45);
  const df = {
    collage: { bg: b.D, fg: "#FFFFFF", ac: "#FFFFFF", al: "l" },
    cards: { bg: b.D, fg: "#FFFFFF", ac: "#FFFFFF", al: "l" },
    curve: { bg: b.cream, fg: dark, ac: b.D, al: "l" },
    bold: { bg: b.N, fg: "#FFFFFF", ac: b.G, al: "l" },
    diagonal: { bg: b.N, fg: "#FFFFFF", ac: b.G, al: "l" },
    framed: { bg: b.N, fg: "#EDE6DA", ac: b.G, al: "l" },
    editorial: { bg: b.cream, fg: ink, ac: ink, al: "c" },
  }[st];
  const BG = o.bg ?? df.bg;
  const FG = o.fg ?? (contrast(df.fg, BG) >= 4.5 ? df.fg : textOn(BG));
  const AC = o.ac ?? (contrast(df.ac, BG) >= 3 ? df.ac : FG);
  const SH =
    st === "curve" && o.sh
      ? mixHex(o.sh, BG, 0.26)
      : (o.sh ??
        {
          curve: mixHex(AC, BG, 0.22),
          diagonal: AC,
          bold: mixHex(AC, BG, 0.4),
          framed: mixHex(AC, BG, 0.7),
          collage: b.tint,
          cards: b.tint,
          editorial: AC,
        }[st]);
  return { BG, FG, AC, SH, al: (o.al ?? df.al) as "l" | "c" };
}
