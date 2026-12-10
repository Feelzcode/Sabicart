"use client";

import { cn } from "@sabicart/ui";
import { useEffect, useMemo, useState } from "react";
import {
  COVER_FOR,
  COVERS,
  type CoverOpt,
  contrast,
  coverBase,
  coverColours,
  coverFree,
  fitAccent,
  type Look,
  type StyleId,
  tcOf,
} from "@/lib/look";

const ROWS: Record<string, [string, string] | undefined> = {
  curve: ["Curve", "Shown as a soft tint of the colour you pick"],
  diagonal: ["Divider stripe", "The slanted line between text and photo"],
  bold: ["Corner glow", "The colour fading in from the top left"],
  framed: ["Frame", "The thin line around the cover"],
  collage: ["Photo side", "Background behind the product photos"],
  cards: ["Photo side", "Background behind the product cards"],
};
const SHOW = [
  ["logo", "Logo"],
  ["kind", "Store type"],
  ["tag", "Tagline"],
  ["chips", "Trust"],
  ["addr", "Address"],
] as const;
const HAS: Record<StyleId, string[]> = {
  collage: ["logo", "kind", "tag", "chips", "addr"],
  cards: ["logo", "kind", "tag", "chips", "addr"],
  curve: ["kind", "tag", "chips", "addr"],
  bold: ["kind", "tag", "chips", "addr"],
  diagonal: ["kind", "tag", "chips", "addr"],
  framed: ["logo", "kind", "tag", "chips", "addr"],
  editorial: ["kind", "tag", "chips", "addr"],
};
const HIDDEN: Partial<Record<StyleId, string[]>> = {
  collage: ["kind", "chips"],
  cards: ["kind", "chips"],
  editorial: ["chips"],
};

const b64 = (s: string) =>
  btoa(unescape(encodeURIComponent(s)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

export function ShareCover({
  slug,
  tpl,
  look,
  name,
  tag,
  logo,
  growth,
  setLook,
  say,
}: {
  slug: string;
  tpl: string;
  look: Look;
  name: string;
  tag: string;
  logo: string | null;
  growth: boolean;
  setLook: (fn: (l: Look) => Look) => void;
  say: (t: string) => void;
}) {
  const st = look.cover ?? "classic";
  const [n, setN] = useState(3);
  const tc = tcOf(tpl);
  const base = coverBase(fitAccent(look.acc ?? tc.own, tc).hex);
  // Rebuild the server pictures a moment after typing stops, not on every key.
  const key = JSON.stringify({
    c: look.covx,
    a: look.acc,
    t: look.trust,
    w: look.warT,
    h: look.hero,
    name,
    tag,
    logo,
    tpl,
    n,
  });
  const [k, setK] = useState(key);
  useEffect(() => {
    const t = setTimeout(() => setK(key), 700);
    return () => clearTimeout(t);
  }, [key]);
  const src = useMemo(() => {
    const draft = JSON.parse(k);
    return (cover: string) =>
      `/api/og/store?s=${encodeURIComponent(slug)}&n=${draft.n}&d=${b64(JSON.stringify({ cover, covx: draft.c, acc: draft.a, trust: draft.t, warT: draft.w, hero: draft.h, name: draft.name, tag: draft.tag, logo: draft.logo, tpl: draft.tpl }))}`;
  }, [k, slug]);

  const opt: CoverOpt = st === "classic" ? {} : (look.covx?.[st] ?? {});
  const setOpt = (fn: (o: CoverOpt) => CoverOpt) =>
    setLook((l) => {
      if (st === "classic") return l;
      const next = fn({ ...(l.covx?.[st] ?? {}) });
      const covx = { ...l.covx, [st]: next };
      if (!Object.keys(JSON.parse(JSON.stringify(next))).length) delete covx[st];
      return { ...l, covx };
    });
  const cc = st === "classic" ? null : coverColours(st, base, opt);
  const hidden = (x: string) =>
    (opt.hide?.[x as keyof NonNullable<CoverOpt["hide"]>] ??
      (st !== "classic" && HIDDEN[st]?.includes(x))) === true;
  const okCurve = st !== "curve" || !cc || Math.min(contrast(cc.FG, cc.SH), contrast(cc.AC, cc.SH)) >= 3;
  const ok = !cc || (contrast(cc.FG, cc.BG) >= 4.5 && okCurve);
  const quick = [
    ["Brand", base.A],
    ["Deep", base.D],
    ["Light", "#FFFFFF"],
    ["Dark", "#111111"],
  ];
  const colourRow = (key: "bg" | "fg" | "ac" | "sh", label: string, hint: string) => {
    if (!cc) return null;
    const cur = { bg: cc.BG, fg: cc.FG, ac: cc.AC, sh: cc.SH }[key];
    return (
      <div key={key} className="grid grid-cols-[40px_1fr] items-center gap-x-3 gap-y-1.5">
        <label
          className="relative row-span-2 size-10 cursor-pointer overflow-hidden rounded-xl border border-line"
          style={{ background: cur }}
        >
          <input
            type="color"
            aria-label={label}
            value={cur}
            onChange={(e) => setOpt((o) => ({ ...o, [key]: e.target.value }))}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
        <span className="flex items-baseline justify-between gap-2">
          <span>
            <b className="block text-sm">{label}</b>
            <small className="text-xs text-muted">{hint}</small>
          </span>
          <small className="font-mono text-[11px] text-muted">{opt[key] ? cur.toUpperCase() : "Auto"}</small>
        </span>
        <span className="flex items-center gap-1.5">
          {quick.map(([qn, h]) => (
            <button
              key={qn}
              type="button"
              title={qn}
              aria-label={`${label}: ${qn}`}
              onClick={() => setOpt((o) => ({ ...o, [key]: h }))}
              className="size-6 rounded-md border border-black/20"
              style={{ background: h }}
            />
          ))}
          {opt[key] ? (
            <button
              type="button"
              onClick={() => setOpt((o) => ({ ...o, [key]: undefined }))}
              className="rounded-md border border-line px-2 text-xs font-bold text-emerald-deep"
            >
              Auto
            </button>
          ) : null}
        </span>
      </div>
    );
  };

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 border-t border-line pt-5">
      <div>
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
          <b>Share cover</b>
          <small className="text-xs text-muted">What buyers see when you share your link</small>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {COVERS.map(([id, label]) => {
            const free = coverFree(id, tpl);
            return (
              <button
                key={id}
                type="button"
                aria-pressed={st === id}
                onClick={() =>
                  !free && !growth
                    ? say(`The ${label} cover is on the Growth plan.`)
                    : setLook((l) => ({ ...l, cover: id === "classic" ? undefined : id }))
                }
                className={cn(
                  "rounded-xl border p-1.5 text-left",
                  st === id ? "border-ink ring-1 ring-ink" : "border-line",
                )}
              >
                {/* biome-ignore lint/performance/noImgElement: server-drawn preview */}
                <img
                  src={src(id)}
                  alt=""
                  loading="lazy"
                  className="aspect-[1200/630] w-full rounded-lg bg-sub object-cover"
                />
                <span className="block px-0.5 pt-1.5 text-xs font-bold">
                  {label}
                  {id === COVER_FOR[tpl] ? (
                    <em className="ml-1 font-bold text-emerald-deep not-italic">Suggested</em>
                  ) : null}
                  {id === "classic" ? (
                    <em className="ml-1 font-medium text-muted not-italic">Current</em>
                  ) : null}
                  {!free && !growth ? (
                    <em className="ml-1 rounded bg-navy-select px-1 text-[10px] text-ink not-italic">
                      Growth
                    </em>
                  ) : null}
                  {id !== "classic" && look.covx?.[id] ? (
                    <em className="ml-1 font-medium text-muted not-italic">· edited</em>
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {cc && st !== "classic" ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 rounded-xl border border-line bg-sub p-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <b className="text-sm">Adjust {COVERS.find((c) => c[0] === st)?.[1]}</b>
            <small className="text-xs text-muted">Only changes this cover</small>
          </div>
          {colourRow("bg", "Background", "Left side and page colour")}
          {colourRow("fg", "Text", "Name, tagline and address")}
          {colourRow(
            "ac",
            "Accent",
            st === "collage" || st === "cards" ? "Address label" : "Highlighted words and labels",
          )}
          {ROWS[st] ? colourRow("sh", ROWS[st][0], ROWS[st][1]) : null}
          <p
            className={cn(
              "justify-self-start rounded-lg px-2.5 py-1 text-xs font-bold",
              ok ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900",
            )}
          >
            {ok
              ? "✓ Easy to read"
              : okCurve
                ? "⚠ Text is hard to read on this background"
                : "⚠ The name is hard to read over the curve. Try a lighter curve."}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
            Text position
            <Seg
              items={[
                ["l", "Left"],
                ["c", "Centre"],
              ]}
              val={cc.al}
              on={(v) => setOpt((o) => ({ ...o, al: v as "l" | "c" }))}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
            Left side width
            <Seg
              items={[
                ["compact", "Narrow"],
                ["", "Standard"],
                ["wide", "Wide"],
              ]}
              val={opt.w ?? ""}
              on={(v) => setOpt((o) => ({ ...o, w: (v || undefined) as CoverOpt["w"] }))}
            />
          </div>
          <div className="flex flex-wrap items-start justify-between gap-2 text-sm font-semibold">
            Show
            <span className="flex flex-wrap justify-end gap-1.5">
              {SHOW.filter(([x]) => HAS[st].includes(x)).map(([x, lbl]) => (
                <button
                  key={x}
                  type="button"
                  aria-pressed={!hidden(x)}
                  onClick={() => setOpt((o) => ({ ...o, hide: { ...o.hide, [x]: !hidden(x) } }))}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-semibold",
                    hidden(x) ? "border-line bg-surface text-muted" : "border-ink bg-ink text-canvas",
                  )}
                >
                  {lbl}
                </button>
              ))}
            </span>
          </div>
          {look.covx?.[st] ? (
            <button
              type="button"
              onClick={() =>
                setLook((l) => {
                  const covx = { ...l.covx };
                  delete covx[st];
                  return { ...l, covx };
                })
              }
              className="justify-self-start text-sm font-bold text-emerald-deep"
            >
              ↺ Reset {COVERS.find((c) => c[0] === st)?.[1]} to its original look
            </button>
          ) : null}
        </div>
      ) : null}

      <div>
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
          <b>Preview</b>
          <small className="text-xs text-muted">The exact picture WhatsApp, Instagram and Facebook get</small>
        </div>
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          {/* biome-ignore lint/performance/noImgElement: server-drawn preview */}
          <img
            src={src(st)}
            alt="Your share cover"
            className="aspect-[1200/630] w-full bg-sub object-cover"
          />
          <div className="bg-sub px-3 py-2 text-sm">
            <b className="block truncate">
              {look.hero?.h
                ? `${look.hero.h} · ${name}`
                : tag
                  ? `${name} · ${tag.replace(/[.·].*$/, "")}`
                  : name}
            </b>
            <small className="text-xs text-muted">Your store link</small>
          </div>
        </div>
        {st !== "classic" && !(look.hero?.img && !look.hero.img.startsWith("/templates/")) ? (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
            Try it with
            <Seg
              items={[
                ["3", "3+ products"],
                ["2", "2"],
                ["1", "1"],
                ["0", "None"],
              ]}
              val={String(n)}
              on={(v) => setN(Number(v))}
            />
          </div>
        ) : null}
        <p className="mt-2 text-xs text-muted">
          Uses your logo, colour, tagline and trust details, with your own banner photo or your in-stock
          products. Each product link gets its own version with that product&apos;s photo and price.
        </p>
      </div>
    </div>
  );
}

const Seg = ({ items, val, on }: { items: [string, string][]; val: string; on: (v: string) => void }) => (
  <span className="inline-flex rounded-xl bg-surface p-1">
    {items.map(([k, n]) => (
      <button
        key={k}
        type="button"
        onClick={() => on(k)}
        aria-pressed={val === k}
        className={cn(
          "rounded-lg px-2.5 py-1 text-xs font-semibold",
          val === k ? "bg-sub text-ink" : "text-muted",
        )}
      >
        {n}
      </button>
    ))}
  </span>
);
