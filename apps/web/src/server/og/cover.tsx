// biome-ignore-all lint/performance/noImgElement: next/og draws these into an image; they are never a web page
// biome-ignore-all lint/a11y/noSvgWithoutTitle: shapes drawn into an image; a <title> would be drawn as text
import "server-only";
import sharp from "sharp";
import { type CoverBase, type CoverOpt, coverColours, mixHex, type StyleId, textOn } from "@/lib/look";

/** 1200×630 share covers, drawn on the server. The same seven styles as Customise store. */

export type CoverInput = {
  base: CoverBase;
  name: string;
  tag: string;
  logo: string | null;
  addr: string;
  kind: string;
  chips: string[];
  /** The seller's own banner photo (with focus), or the first product photo. */
  photo: { src: string; fx: number; fy: number } | null;
  own: boolean;
  /** Name the logo initials come from, when it differs from the headline (product covers). */
  mark?: string;
  prods: { src: string; n: string; p: string }[];
};

const HIDDEN: Partial<Record<StyleId, Record<string, boolean>>> = {
  collage: { kind: true, chips: true },
  cards: { kind: true, chips: true },
  editorial: { chips: true },
};

/* ---------- images: fetched, cropped around the focus point, inlined ---------- */
export async function crop(
  origin: string,
  src: string,
  w: number,
  h: number,
  fx = 50,
  fy = 30,
): Promise<string | null> {
  try {
    const url = src.startsWith("/") ? `${origin}${src}` : src;
    if (!/^https?:\/\//.test(url)) return null;
    const r = await fetch(url);
    if (!r.ok) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    const meta = await sharp(buf).metadata();
    const iw = meta.width ?? w;
    const ih = meta.height ?? h;
    const s = Math.max(w / iw, h / ih);
    const rw = Math.max(w, Math.round(iw * s));
    const rh = Math.max(h, Math.round(ih * s));
    const left = Math.min(rw - w, Math.max(0, Math.round((fx / 100) * rw - w / 2)));
    const top = Math.min(rh - h, Math.max(0, Math.round((fy / 100) * rh - h / 2)));
    const out = await sharp(buf)
      .resize(rw, rh)
      .extract({ left, top, width: Math.round(w), height: Math.round(h) })
      .jpeg({ quality: 82 })
      .toBuffer();
    return `data:image/jpeg;base64,${out.toString("base64")}`;
  } catch {
    return null;
  }
}

/* ---------- fonts: loaded once per server, falls back to the built-in font ---------- */
type Font = {
  name: string;
  data: ArrayBuffer;
  weight: 400 | 500 | 600 | 700 | 800 | 900;
  style: "normal" | "italic";
};
let fontsP: Promise<Font[]> | null = null;
export function coverFonts(): Promise<Font[]> {
  if (!fontsP)
    fontsP = (async () => {
      const css = await fetch(
        "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;700;800&family=Fraunces:ital,wght@0,600;1,400&family=Archivo:wght@800;900&family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&display=swap",
        { headers: { "user-agent": "curl/8" } },
      ).then((r) => (r.ok ? r.text() : ""));
      const out: Font[] = [];
      for (const b of css.split("@font-face").slice(1)) {
        const fam = b.match(/font-family:\s*'([^']+)'/)?.[1];
        const wt = Number(b.match(/font-weight:\s*(\d+)/)?.[1] ?? 400) as Font["weight"];
        const it = /font-style:\s*italic/.test(b);
        const url = b.match(/url\((https:[^)]+)\)/)?.[1];
        if (!fam || !url) continue;
        const r = await fetch(url);
        if (r.ok)
          out.push({ name: fam, data: await r.arrayBuffer(), weight: wt, style: it ? "italic" : "normal" });
      }
      // Currency signs (₦, ₵…) for prices, from a tiny subset of Noto Sans.
      const sym = await fetch(
        `https://fonts.googleapis.com/css2?family=Noto+Sans:wght@700&text=${encodeURIComponent("₦₵€£$0123456789,.")}`,
        { headers: { "user-agent": "curl/8" } },
      ).then((r) => (r.ok ? r.text() : ""));
      const su = sym.match(/url\((https:[^)]+)\)/)?.[1];
      if (su) {
        const r = await fetch(su);
        if (r.ok) out.push({ name: "Noto Sans", data: await r.arrayBuffer(), weight: 700, style: "normal" });
      }
      if (!out.length) fontsP = null;
      return out;
    })().catch(() => {
      fontsP = null;
      return [];
    });
  return fontsP;
}

const SANS = "'Plus Jakarta Sans'";
const fitN = (name: string, base: number, chars: number) =>
  Math.round(base * Math.min(1, chars / Math.max(name.length, 1)));
const twoTone = (n: string): [string, string] => {
  const w = n.split(/\s+/);
  if (w.length < 2) return [n, ""];
  const h = Math.ceil(w.length / 2);
  return [w.slice(0, h).join(" "), w.slice(h).join(" ")];
};
const initials = (n: string) =>
  n
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();

type Box = { x: number; y: number; w: number; h: number };
const abs = (b: Box, extra: React.CSSProperties = {}): React.CSSProperties => ({
  position: "absolute",
  left: b.x,
  top: b.y,
  width: b.w,
  height: b.h,
  display: "flex",
  ...extra,
});

export async function renderCover(
  st: StyleId,
  c0: CoverInput,
  origin: string,
  o: CoverOpt = {},
  hasFonts = true,
) {
  // Without fonts the built-in one has no ₦, so prices read N55,000 instead.
  const fix = (t: string) => (hasFonts ? t : t.replace(/₦/g, "N"));
  const c: CoverInput = {
    ...c0,
    tag: fix(c0.tag),
    name: fix(c0.name),
    prods: c0.prods.map((p) => ({ ...p, n: fix(p.n), p: fix(p.p) })),
  };
  const k = o.w === "compact" ? -90 : o.w === "wide" ? 90 : 0;
  const { BG, FG, AC, SH, al } = coverColours(st, c.base, o);
  const hide = { ...HIDDEN[st], ...o.hide };
  const show = (x: string) => !hide[x as keyof typeof hide];
  const none = !c.photo && !c.prods.length;
  const [n1, n2] = twoTone(c.name);
  const center = al === "c";
  const col = (b: Box, font: string, extra: React.CSSProperties = {}): React.CSSProperties =>
    abs(b, {
      flexDirection: "column",
      color: FG,
      fontFamily: font,
      alignItems: center ? "center" : "flex-start",
      textAlign: center ? "center" : "left",
      ...extra,
    });
  const logoImg = c.logo ? await crop(origin, c.logo, 160, 160, 50, 50) : null;
  const mono = (bg: string, fg: string, sz = 92) =>
    show("logo") ? (
      logoImg ? (
        <img
          src={logoImg}
          width={sz}
          height={sz}
          style={{ width: sz, height: sz, borderRadius: sz, border: `3px solid ${fg}` }}
          alt=""
        />
      ) : (
        <div
          style={{
            display: "flex",
            width: sz,
            height: sz,
            borderRadius: sz,
            background: bg,
            color: fg,
            border: `3px solid ${fg}`,
            alignItems: "center",
            justifyContent: "center",
            fontSize: Math.round(sz * 0.3),
            fontWeight: 700,
            fontFamily: "Fraunces",
          }}
        >
          {initials(c.mark ?? c.name)}
        </div>
      )
    ) : null;
  const photo = async (b: Box, extra: React.CSSProperties = {}) => {
    if (!c.photo) return null;
    const src = await crop(origin, c.photo.src, b.w, b.h, c.photo.fx, c.photo.fy);
    return src ? <img src={src} width={b.w} height={b.h} style={{ ...abs(b), ...extra }} alt="" /> : null;
  };
  const tile = async (b: Box, i: number, extra: React.CSSProperties = {}) => {
    const p = c.prods[i];
    const src = p ? await crop(origin, p.src, b.w, b.h, 50, 20) : null;
    return src ? (
      <img
        key={i}
        src={src}
        width={b.w}
        height={b.h}
        style={{ ...abs(b), borderRadius: 16, ...extra }}
        alt=""
      />
    ) : null;
  };
  const kind = (s: React.CSSProperties) =>
    show("kind") ? <div style={{ display: "flex", ...s }}>{c.kind}</div> : null;
  const tag = (s: React.CSSProperties) =>
    show("tag") && c.tag ? (
      <div
        style={{
          display: "block",
          lineClamp: 2,
          ...s,
        }}
      >
        {c.tag}
      </div>
    ) : null;
  const addr = (s: React.CSSProperties) => {
    if (!show("addr")) return null;
    const fs = Number(s.fontSize) || 34;
    const size = Math.round(fs * Math.min(1, 24 / Math.max(c.addr.length, 1)));
    return <div style={{ display: "flex", whiteSpace: "nowrap", ...s, fontSize: size }}>{c.addr}</div>;
  };
  const chip = c.chips[0];
  const nameTwo = (
    font: string,
    size: number,
    weight: number,
    accentTwo: boolean,
    extra: React.CSSProperties = {},
  ) => (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        fontFamily: font,
        fontWeight: weight,
        fontSize: size,
        lineHeight: 1,
        textTransform: "uppercase",
        marginTop: "auto",
        alignItems: center ? "center" : "flex-start",
        ...extra,
      }}
    >
      <div style={{ display: "flex" }}>{n1}</div>
      {n2 ? <div style={{ display: "flex", color: accentTwo ? AC : FG }}>{n2}</div> : null}
    </div>
  );

  let body: React.ReactNode;
  if (st === "collage" || st === "cards") {
    const L = none ? 1200 : (st === "cards" ? 560 : 600) + k;
    const n = c.prods.length;
    const right: React.ReactNode[] = [];
    if (c.own && !none) right.push(await photo({ x: L, y: 0, w: 1200 - L, h: 630 }));
    else if (n) {
      right.push(<div key="t" style={abs({ x: L, y: 0, w: 1200 - L, h: 630 }, { background: SH })} />);
      const P = 36;
      const g = st === "cards" ? 20 : 16;
      const W = 1200 - L - P * 2;
      const H = 630 - P * 2;
      if (st === "collage") {
        if (n >= 3) {
          const a = Math.round(W * 0.57);
          right.push(
            await tile({ x: L + P, y: P, w: a, h: H }, 0),
            await tile({ x: L + P + a + g, y: P, w: W - a - g, h: (H - g) / 2 }, 1),
            await tile({ x: L + P + a + g, y: P + (H + g) / 2, w: W - a - g, h: (H - g) / 2 }, 2),
          );
        } else if (n === 2)
          right.push(
            await tile({ x: L + P, y: P, w: (W - g) / 2, h: H }, 0),
            await tile({ x: L + P + (W + g) / 2, y: P, w: (W - g) / 2, h: H }, 1),
          );
        else
          right.push(
            await tile({ x: L + P + 60, y: P + 10, w: W - 120, h: H - 20 }, 0, { border: "8px solid #fff" }),
          );
      } else {
        const cw = n === 1 ? Math.min((W - g * (n - 1)) / n, 380) : (W - g * (n - 1)) / n;
        const x0 = L + P + (n === 1 ? (W - cw) / 2 : 0);
        for (let i = 0; i < n; i++) {
          const p = c.prods[i];
          const ih = H - 24 - (n === 3 ? 110 : 120);
          const src = p ? await crop(origin, p.src, Math.round(cw - 24), Math.round(ih), 50, 20) : null;
          right.push(
            <div
              key={`c${i}`}
              style={abs(
                { x: x0 + i * (cw + g), y: P, w: cw, h: H },
                {
                  flexDirection: "column",
                  background: "#fff",
                  borderRadius: 20,
                  padding: 12,
                  fontFamily: SANS,
                },
              )}
            >
              {src ? (
                <img src={src} width={cw - 24} height={ih} style={{ borderRadius: 12 }} alt="" />
              ) : (
                <div
                  style={{
                    display: "flex",
                    width: cw - 24,
                    height: ih,
                    background: "#eee",
                    borderRadius: 12,
                  }}
                />
              )}
              <div
                style={{
                  display: "flex",
                  fontSize: n === 3 ? 30 : 34,
                  fontWeight: 700,
                  color: "#111",
                  marginTop: 12,
                  lineHeight: 1.2,
                  maxHeight: (n === 3 ? 30 : 34) * 2.4,
                  overflow: "hidden",
                }}
              >
                {p?.n ?? ""}
              </div>
              <div style={{ display: "flex", fontSize: n === 3 ? 28 : 32, fontWeight: 700, color: "#555" }}>
                {p?.p ?? ""}
              </div>
            </div>,
          );
        }
      }
    }
    body = (
      <>
        <div style={abs({ x: 0, y: 0, w: L, h: 630 }, { background: BG })} />
        <div style={col({ x: 64, y: 0, w: L - 110, h: 630 }, SANS, { justifyContent: "center", gap: 18 })}>
          {mono(mixHex(FG, BG, 0.14), FG)}
          {kind({
            fontSize: 28,
            fontWeight: 700,
            letterSpacing: 3,
            textTransform: "uppercase",
            opacity: 0.85,
          })}
          <div style={{ display: "flex", fontSize: fitN(c.name, 76, 13), fontWeight: 800, lineHeight: 1.05 }}>
            {c.name}
          </div>
          {tag({ fontSize: 44, lineHeight: 1.25, opacity: 0.95 })}
          {show("chips") && c.chips.length ? (
            <div style={{ display: "flex", fontSize: 30, fontWeight: 600, opacity: 0.9 }}>
              {c.chips.slice(0, 2).join(" · ")}
            </div>
          ) : null}
          {addr({
            background: AC,
            color: textOn(AC),
            fontSize: 34,
            fontWeight: 700,
            padding: "10px 24px",
            borderRadius: 40,
            marginTop: 8,
          })}
        </div>
        {right}
      </>
    );
  } else if (st === "curve") {
    body = (
      <>
        <div style={abs({ x: 0, y: 0, w: 1200, h: 630 }, { background: BG })} />
        <div
          style={abs({ x: -260, y: -420, w: 1000 + k, h: 700 }, { background: SH, borderRadius: "50%" })}
        />
        {await photo({ x: 620 + k, y: 0, w: 580 - k, h: 630 })}
        <div style={col({ x: 64, y: 52, w: 520 + k, h: 530 }, SANS)}>
          {kind({ fontSize: 30, fontWeight: 700, letterSpacing: 3, textTransform: "uppercase" })}
          {nameTwo("Fraunces", fitN(c.name, 96, 11), 600, true)}
          {tag({ fontSize: 44, lineHeight: 1.25, marginTop: 20 })}
          {show("chips") && chip ? (
            <div
              style={{
                display: "flex",
                marginTop: 22,
                border: `2px solid ${mixHex(FG, BG, 0.35)}`,
                borderRadius: 40,
                padding: "8px 20px",
                fontSize: 30,
                fontWeight: 700,
                textTransform: "uppercase",
              }}
            >
              {chip}
            </div>
          ) : null}
          {addr({ marginTop: "auto", fontSize: 36, fontWeight: 700 })}
        </div>
      </>
    );
  } else if (st === "bold") {
    const px = 560 + k;
    body = (
      <>
        <div
          style={abs(
            { x: 0, y: 0, w: 1200, h: 630 },
            { backgroundImage: `linear-gradient(115deg, ${SH} 0%, ${BG} 46%)` },
          )}
        />
        {await photo({ x: px, y: 0, w: 1200 - px, h: 630 })}
        {c.photo ? (
          <div
            style={abs(
              { x: px, y: 0, w: Math.round((1200 - px) * 0.3), h: 630 },
              { backgroundImage: `linear-gradient(90deg, ${BG}, transparent)` },
            )}
          />
        ) : null}
        <div style={col({ x: 64, y: 56, w: 580 + k, h: 522 }, SANS)}>
          {kind({
            background: mixHex(AC, BG, 0.22),
            border: `2px solid ${AC}`,
            borderRadius: 40,
            padding: "8px 22px",
            fontSize: 30,
            fontWeight: 800,
            letterSpacing: 2,
            textTransform: "uppercase",
          })}
          {nameTwo("Fraunces", fitN(c.name, 104, 10), 600, true)}
          {tag({ fontSize: 44, lineHeight: 1.25, marginTop: 20 })}
          <div
            style={{
              display: "flex",
              width: "100%",
              height: 2,
              background: mixHex(FG, BG, 0.22),
              margin: "28px 0 20px",
            }}
          />
          {addr({ fontSize: 36, fontWeight: 700 })}
          {show("chips") && chip ? (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                fontSize: 31,
                opacity: 0.92,
                marginTop: 8,
              }}
            >
              <div style={{ display: "flex", width: 10, height: 10, background: FG }} />
              {chip}
            </div>
          ) : null}
        </div>
      </>
    );
  } else if (st === "diagonal") {
    const px = 640 + k;
    body = (
      <>
        <div style={abs({ x: 0, y: 0, w: 1200, h: 630 }, { background: BG })} />
        {await photo({ x: px, y: 0, w: 1200 - px, h: 630 })}
        {c.photo ? (
          <svg
            width="1200"
            height="630"
            viewBox="0 0 1200 630"
            style={{ position: "absolute", left: 0, top: 0 }}
          >
            <polygon points={`${px},0 ${px + 110},0 ${px},630`} fill={BG} />
            <polygon points={`${px + 70},0 ${px + 110},0 ${px},630 ${px - 40},630`} fill={SH} />
          </svg>
        ) : null}
        <div style={col({ x: 64, y: 60, w: 560 + k, h: 514 }, "Archivo")}>
          {kind({ color: AC, fontSize: 31, fontWeight: 800, textTransform: "uppercase", letterSpacing: 1 })}
          {nameTwo("Archivo", fitN(c.name, 104, 10), 900, true, { lineHeight: 0.95 })}
          {tag({ fontFamily: SANS, fontSize: 44, lineHeight: 1.25, marginTop: 20, opacity: 0.95 })}
          {show("chips") && chip ? (
            <div
              style={{
                display: "flex",
                fontFamily: SANS,
                marginTop: 22,
                fontSize: 31,
                fontWeight: 700,
                padding: "8px 14px",
                borderRadius: 8,
                background: mixHex(FG, BG, 0.08),
                border: `2px solid ${mixHex(FG, BG, 0.18)}`,
              }}
            >
              <svg width="26" height="26" viewBox="0 0 24 24" style={{ marginRight: 10 }}>
                <path
                  d="M5 12.5l4.5 4.5L19 7.5"
                  fill="none"
                  stroke={FG}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {chip}
            </div>
          ) : null}
          {addr({ fontFamily: SANS, marginTop: "auto", fontSize: 36, fontWeight: 700, opacity: 0.92 })}
        </div>
      </>
    );
  } else if (st === "framed") {
    body = (
      <>
        <div style={abs({ x: 0, y: 0, w: 1200, h: 630 }, { background: BG })} />
        <div style={abs({ x: 28, y: 28, w: 1144, h: 574 }, { border: `2px solid ${SH}` })} />
        {await photo({ x: 650 + k, y: 70, w: 500 - k, h: 490 })}
        <div style={col({ x: 84, y: 80, w: 520 + k, h: 474 }, "Cormorant Garamond")}>
          {mono("transparent", AC, 70)}
          {kind({
            fontFamily: SANS,
            fontSize: 28,
            letterSpacing: 3,
            textTransform: "uppercase",
            color: AC,
            marginTop: 14,
          })}
          <div
            style={{
              display: "flex",
              fontWeight: 500,
              color: AC,
              fontSize: fitN(c.name, 78, 11),
              lineHeight: 1.02,
              marginTop: "auto",
              textTransform: "uppercase",
              letterSpacing: 2,
            }}
          >
            {c.name}
          </div>
          {tag({ fontStyle: "italic", fontSize: 40, lineHeight: 1.2, marginTop: 14 })}
          {addr({ marginTop: "auto", fontSize: 36, fontWeight: 600 })}
          {show("chips") && chip ? (
            <div
              style={{
                display: "flex",
                fontFamily: SANS,
                fontSize: 30,
                letterSpacing: 1,
                textTransform: "uppercase",
                marginTop: 8,
                color: AC,
              }}
            >
              {chip}
            </div>
          ) : null}
        </div>
      </>
    );
  } else {
    body = (
      <>
        <div style={abs({ x: 0, y: 0, w: 1200, h: 630 }, { background: BG })} />
        {await photo({ x: 600 + k, y: 0, w: 600 - k, h: 630 })}
        <div style={col({ x: 50, y: 56, w: 500 + k, h: 522 }, SANS)}>
          {kind({ fontSize: 30, fontWeight: 700, letterSpacing: 4, textTransform: "uppercase", color: AC })}
          {show("kind") ? (
            <div
              style={{ display: "flex", width: 90, height: 2, background: AC, opacity: 0.5, marginTop: 18 }}
            />
          ) : null}
          <div
            style={{
              display: "flex",
              fontFamily: "Fraunces",
              fontWeight: 600,
              fontSize: fitN(c.name, 92, 11),
              lineHeight: 1,
              marginTop: "auto",
              textTransform: "uppercase",
            }}
          >
            {c.name}
          </div>
          {tag({
            fontFamily: "Fraunces",
            fontStyle: "italic",
            fontSize: 44,
            lineHeight: 1.25,
            marginTop: 20,
          })}
          {show("chips") && c.chips.length ? (
            <div style={{ display: "flex", fontSize: 30, fontWeight: 600, marginTop: 16, opacity: 0.9 }}>
              {c.chips.slice(0, 2).join(" · ")}
            </div>
          ) : null}
          <div
            style={{ display: "flex", width: 90, height: 2, background: AC, opacity: 0.5, marginTop: "auto" }}
          />
          {addr({ marginTop: 18, fontSize: 36, fontWeight: 700 })}
        </div>
      </>
    );
  }
  return (
    <div
      style={{
        display: "flex",
        position: "relative",
        width: 1200,
        height: 630,
        overflow: "hidden",
        background: BG,
        fontFamily: SANS,
      }}
    >
      {body}
    </div>
  );
}
