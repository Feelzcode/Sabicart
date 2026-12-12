"use client";

import { cn } from "@sabicart/ui";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Checkout } from "@/components/checkout";
import { fitAccent, type Look, tcOf } from "@/lib/look";
import { shrinkImage } from "@/lib/shrink-image";
import { templateThumb } from "@/lib/templates";
import { DashTop } from "../shell";
import { customiseTicket, saveCustomise } from "./actions";
import { ShareCover } from "./share-cover";

type StoreIn = {
  slug: string;
  url: string;
  templateId: string;
  name: string;
  tagline: string;
  logoUrl: string | null;
  whatsapp: string;
};
type Tpl = {
  id: string;
  name: string;
  look: string;
  paid: boolean;
  tier: "free" | "growth" | "pro";
  access: "included" | "owned" | "buy" | "upgrade";
  price: number;
};
const TIER_NAME = { free: "Every plan", growth: "Growth", pro: "Pro Luxury" } as const;
const naira = (k: number) => `₦${Math.round(k / 100).toLocaleString("en-NG")}`;
type Draft = { tpl: string; name: string; tagline: string; logo: string | null; wa: string; look: Look };

const LIGHT = [
  ["Forest", "#13332B"],
  ["Terracotta", "#C2643F"],
  ["Indigo", "#1B2A5E"],
  ["Plum", "#5E2B4F"],
  ["Slate", "#4B5563"],
];
const DARK = [
  ["Emerald", "#1FD17A"],
  ["Coral", "#FF7A59"],
  ["Sky", "#38BDF8"],
  ["Rose", "#F472B6"],
  ["Gold", "#C9A56A"],
];
const SHAPE: Record<string, string> = {
  tall: "Tall photos work best",
  round: "Shown in a circle: close-ups work best",
  rect: "Square or landscape photos work best",
  full: "Fills the screen: keep the subject in the middle",
  wide: "Wide photos work best",
};
const STYLES = [
  ["own", "As designed", "The template's own layout."],
  [
    "overlay",
    "Text over photo",
    "Your photo fills the banner with a soft shade so white text stays readable.",
  ],
  ["fade", "Soft fade", "Your photo blends into the page colour behind the text."],
  [
    "panel",
    "Text panel",
    "A card beside your photo on computers, and under it on phones. It moves away from the spot you set in Photo focus.",
  ],
] as const;
const TRUST = [
  ["del", "Delivery", "From your delivery areas"],
  ["pick", "Store pickup", "Shows when you offer pickup"],
  ["ret", "Returns", "From your return policy"],
  ["war", "Warranty", "Only if you really offer one"],
  ["pay", "Payment methods", "From your payment settings"],
] as const;
const TABS = [
  ["brand", "Brand"],
  ["banner", "Banner"],
  ["sections", "Sections"],
  ["trust", "Trust"],
  ["links", "Links"],
] as const;
const RESET_KEYS = ["acc", "font", "corners", "bstyle", "hide"] as const;

const clean = (l: Look): Look => JSON.parse(JSON.stringify(l, (_k, v) => (v === undefined ? undefined : v)));

const Seg = ({
  items,
  val,
  on,
}: {
  items: readonly (readonly [string, string])[];
  val: string;
  on: (v: string) => void;
}) => (
  <span className="inline-flex rounded-xl bg-sub p-1">
    {items.map(([k, n]) => (
      <button
        key={k}
        type="button"
        onClick={() => on(k)}
        aria-pressed={val === k}
        className={cn(
          "rounded-lg px-3 py-1.5 text-sm font-semibold",
          val === k ? "bg-surface text-ink shadow-sm" : "text-muted",
        )}
      >
        {n}
      </button>
    ))}
  </span>
);
const Toggle = ({ on, set, label }: { on: boolean; set: (v: boolean) => void; label: string }) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    aria-label={label}
    onClick={() => set(!on)}
    className={cn("relative h-7 w-12 flex-none rounded-full transition", on ? "bg-emerald" : "bg-line")}
  >
    <span
      className={cn(
        "absolute top-1 size-5 rounded-full bg-white shadow transition",
        on ? "left-6" : "left-1",
      )}
    />
  </button>
);
const Lbl = ({ children, hint }: { children: React.ReactNode; hint?: string }) => (
  <div className="mb-2 flex items-baseline justify-between gap-3">
    <span className="font-bold">{children}</span>
    {hint ? <small className="text-xs text-muted">{hint}</small> : null}
  </div>
);

export function CustomiseForm({
  store,
  look,
  growth,
  templates: tplsIn,
  canBuyTemplates,
}: {
  store: StoreIn;
  look: Look;
  growth: boolean;
  templates: Tpl[];
  plan: "STARTER" | "GROWTH" | "PRO";
  canBuyTemplates: boolean;
}) {
  const [templates, setTemplates] = useState(tplsIn);
  const [market, setMarket] = useState<"all" | "free" | "growth" | "pro" | "mine">("all");
  const [buyTpl, setBuyTpl] = useState<Tpl | null>(null);
  const [checkoutTpl, setCheckoutTpl] = useState<Tpl | null>(null);
  const router = useRouter();
  const initial: Draft = useMemo(
    () => ({
      tpl: store.templateId,
      name: store.name,
      tagline: store.tagline,
      logo: store.logoUrl,
      wa: store.whatsapp,
      look,
    }),
    [store, look],
  );
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const [d, setD] = useState<Draft>(initial);
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("brand");
  const [shut, setShut] = useState<string[]>([]);
  const toggleShut = (k: string) => setShut((x) => (x.includes(k) ? x.filter((y) => y !== k) : [...x, k]));
  const [dev, setDev] = useState<"mob" | "desk">("mob");
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [gallery, setGallery] = useState(false);
  // Open the template market when linked from Plan & billing.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("market") === "1") setGallery(true);
  }, []);
  const [keepAcc, setKeepAcc] = useState(true);
  const [confirmReset, setConfirmReset] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(d) !== saved;
  const tc = tcOf(d.tpl);
  const tpl = templates.find((t) => t.id === d.tpl);
  const L = d.look;
  const setL = (fn: (l: Look) => Look) => setD((x) => ({ ...x, look: clean(fn({ ...x.look })) }));
  const acc = L.acc ?? tc.own;
  const fit = fitAccent(acc, tc);
  const palette: [string, string][] = [
    ["Template colour", tc.own],
    ...((tc.dark ? DARK : LIGHT).filter((c) => c[1]?.toLowerCase() !== tc.own.toLowerCase()) as [
      string,
      string,
    ][]),
  ];
  const sampleHero = !L.hero?.img || L.hero.img.startsWith("/templates/");
  const heroSrc = L.hero?.img ?? (tc.imgs[0] ? `/templates/${d.tpl}/img/${tc.imgs[0]}.webp` : null);

  // ---- live preview: the real store page, with the draft sent in ----
  const fm = useRef<HTMLIFrameElement>(null);
  const fd = useRef<HTMLIFrameElement>(null);
  const draftLook = useCallback(
    () => ({ ...d.look, name: d.name, tag: d.tagline, logo: d.logo, wa: d.wa }),
    [d],
  );
  const post = useCallback(() => {
    for (const f of [fm.current, fd.current])
      f?.contentWindow?.postMessage({ type: "sc-look", look: draftLook() }, location.origin);
  }, [draftLook]);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin === location.origin && e.data?.type === "sc-look-ready") post();
    };
    addEventListener("message", on);
    return () => removeEventListener("message", on);
  }, [post]);
  useEffect(() => {
    const t = setTimeout(post, 90);
    return () => clearTimeout(t);
  }, [post]);
  const src = `/s/${store.slug}?cz=1&tpl=${d.tpl}`;
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(300);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function upload(file: File, what: "logo" | "hero") {
    setBusy(what);
    setMsg(null);
    try {
      const t = await customiseTicket();
      if (!t.ok) throw new Error(t.error);
      const f = await shrinkImage(file);
      const fdata = new FormData();
      for (const [k, v] of Object.entries(t.ticket.fields)) fdata.append(k, String(v));
      fdata.append("file", f);
      const r = await fetch(t.ticket.url, { method: "POST", body: fdata });
      const j = (await r.json()) as { secure_url?: string };
      if (!r.ok || !j.secure_url) throw new Error("The photo didn't upload. Try again.");
      const url = j.secure_url;
      if (what === "logo") setD((x) => ({ ...x, logo: url }));
      else setL((l) => ({ ...l, hero: { ...l.hero, img: url, fx: 50, fy: 30 } }));
    } catch (e) {
      setMsg({ t: (e as Error).message, ok: false });
    } finally {
      setBusy(null);
    }
  }

  function switchTpl(id: string) {
    const now = tcOf(id);
    setD((x) => {
      const l: Look = { ...x.look };
      if (!keepAcc) delete l.acc;
      delete l.font;
      if (!now.hero) delete l.bstyle;
      else l.bstyle = undefined;
      if (l.hero?.img?.startsWith("/templates/")) l.hero = { ...l.hero, img: undefined };
      if (l.hero) l.hero = { ...l.hero, fx: undefined, fy: undefined };
      delete l.hide;
      return { ...x, tpl: id, look: clean(l) };
    });
    setGallery(false);
    setMsg({
      t: `Now previewing ${templates.find((t) => t.id === id)?.name}. Font and banner style reset to suit it. Publish to make it live.`,
      ok: true,
    });
  }

  function save() {
    setMsg(null);
    if (tpl && d.tpl !== initial.tpl && (tpl.access === "buy" || tpl.access === "upgrade")) {
      setBuyTpl(tpl);
      return;
    }
    start(async () => {
      const r = await saveCustomise({
        templateId: d.tpl,
        name: d.name,
        tagline: d.tagline,
        logoUrl: d.logo,
        whatsapp: d.wa,
        look: d.look,
      });
      if (r.ok) {
        setSaved(JSON.stringify(d));
        setMsg({
          t: "Published. Your store is updated (it can take up to 30 seconds to show everywhere).",
          ok: true,
        });
        router.refresh();
      } else setMsg({ t: r.error, ok: false });
    });
  }

  const input =
    "h-11 w-full rounded-xl border border-line bg-surface px-3 text-[15px] outline-none focus:border-ink";
  const card = "grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5 rounded-card border border-line bg-surface p-5";
  /** On a laptop every section shows as a fold-out; on a phone the tabs pick one. */
  const zc = (k: string) =>
    cn(
      card,
      "group lg:gap-3.5 lg:px-4 lg:pb-4 data-[shut]:lg:pb-0 data-[shut]:lg:[&>*:not(:first-child)]:hidden",
      tab !== k && "max-lg:hidden",
    );

  const scale = Math.max(0.05, dev === "mob" ? Math.min(w, 340) / 390 : w / 1366);
  const frameH = dev === "mob" ? 720 : Math.round(w * 0.62);

  return (
    <main className="grid grid-cols-[minmax(0,1fr)] gap-4 pb-12">
      <DashTop title="Customise store" />
      <div className="-mt-2 flex flex-wrap items-center justify-between gap-3">
        <div />
        <div className="flex items-center gap-2">
          {dirty ? <span className="text-sm font-semibold text-amber-700">● Unsaved changes</span> : null}
          <button
            type="button"
            disabled={!dirty || pending}
            onClick={() => {
              setD(JSON.parse(saved));
              setMsg(null);
            }}
            className="h-11 rounded-button border border-line px-4 font-bold disabled:opacity-40"
          >
            Discard
          </button>
          <button
            type="button"
            disabled={!dirty || pending}
            onClick={save}
            className="h-11 rounded-button bg-emerald px-5 font-bold text-white disabled:opacity-40"
          >
            {pending ? "Publishing…" : "Save & publish"}
          </button>
        </div>
      </div>
      {msg ? (
        <p
          role="status"
          className={cn(
            "rounded-xl px-4 py-3 text-sm font-semibold",
            msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800",
          )}
        >
          {msg.t}
        </p>
      ) : null}

      <div className="flex gap-2 lg:hidden">
        <Seg
          items={[
            ["edit", "Edit"],
            ["preview", "Preview"],
          ]}
          val={mode}
          on={(v) => setMode(v as "edit" | "preview")}
        />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(330px,430px)_minmax(0,1fr)] lg:gap-[22px]">
        <div
          className={cn(
            "grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4",
            mode === "preview" && "hidden lg:grid",
          )}
        >
          <div className="sticky top-0 z-[15] flex gap-1 overflow-x-auto rounded-[14px] border border-line bg-surface p-1 lg:hidden">
            {TABS.map(([k, n]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                aria-selected={tab === k}
                role="tab"
                className={cn(
                  "h-10 flex-1 rounded-[10px] px-3 text-sm font-bold",
                  tab === k ? "bg-ink text-canvas" : "text-muted",
                )}
              >
                {n}
              </button>
            ))}
          </div>

          <section className={zc("brand")} data-shut={shut.includes("brand") ? "" : undefined}>
            <button
              type="button"
              aria-expanded={!shut.includes("brand")}
              onClick={() => toggleShut("brand")}
              className="-mx-5 -mt-5 hidden items-center justify-between px-4 py-[15px] text-left text-base font-bold text-ink lg:flex"
            >
              Brand identity
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="size-[18px] fill-none stroke-current stroke-2 transition-transform duration-300 group-data-[shut]:-rotate-90"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            <div className="flex items-center gap-3 rounded-xl border border-line bg-sub p-3">
              {/* biome-ignore lint/performance/noImgElement: template thumbnail */}
              <img
                src={templateThumb(d.tpl, "phone")}
                alt=""
                className="h-[72px] w-[52px] flex-none rounded-lg object-cover object-top"
              />
              <div className="min-w-0 flex-1">
                <small className="text-xs font-semibold text-muted">Template</small>
                <b className="block truncate">{tpl?.name}</b>
                <span className="text-sm text-muted">
                  {tpl?.look}
                  {tpl?.paid ? ` · ${TIER_NAME[tpl.tier]}` : ""}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setGallery(true)}
                className="h-10 rounded-button border border-line bg-surface px-4 font-bold"
              >
                Change
              </button>
            </div>
            {tpl && d.tpl !== initial.tpl && (tpl.access === "buy" || tpl.access === "upgrade") ? (
              <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                🔒 <b>This is a {TIER_NAME[tpl.tier]} template.</b> You can try it here.{" "}
                {tpl.access === "buy" && canBuyTemplates
                  ? `To publish it, buy it once for ${naira(tpl.price)} or upgrade.`
                  : `Publishing it needs ${tpl.tier === "pro" ? "Pro Brand" : "Growth"}.`}
              </p>
            ) : null}
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="-mt-2 justify-self-start text-sm font-bold text-emerald-deep"
            >
              ↺ Reset to {tpl?.name}&apos;s original design
            </button>

            <div className="grid grid-cols-[auto_1fr] gap-4">
              <div>
                <Lbl>Logo</Lbl>
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-line p-2">
                  {d.logo ? (
                    // biome-ignore lint/performance/noImgElement: logo preview
                    <img src={d.logo} alt="" className="size-11 rounded-full object-cover" />
                  ) : (
                    <span
                      className="grid size-11 place-items-center rounded-full text-xs font-bold text-white"
                      style={{ background: fit.hex }}
                    >
                      {d.name
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((x) => x[0])
                        .join("")
                        .toUpperCase()}
                    </span>
                  )}
                  <span className="text-sm font-bold text-emerald-deep">
                    {busy === "logo" ? "Uploading…" : d.logo ? "Change" : "Upload"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => e.target.files?.[0] && upload(e.target.files[0], "logo")}
                  />
                </label>
                {d.logo ? (
                  <button
                    type="button"
                    onClick={() => setD((x) => ({ ...x, logo: null }))}
                    className="mt-1 text-xs font-semibold text-muted"
                  >
                    Remove
                  </button>
                ) : null}
              </div>
              <div>
                <Lbl>Store name</Lbl>
                <input
                  className={input}
                  value={d.name}
                  maxLength={60}
                  onChange={(e) => setD((x) => ({ ...x, name: e.target.value }))}
                />
              </div>
            </div>
            <div>
              <Lbl hint={`${d.tagline.length}/70`}>Store tagline</Lbl>
              <input
                className={input}
                value={d.tagline}
                maxLength={70}
                placeholder="e.g. Handmade Ankara pieces for every occasion."
                onChange={(e) => setD((x) => ({ ...x, tagline: e.target.value }))}
              />
              <p className="mt-1 text-xs text-muted">
                {tc.head
                  ? "Shows under your banner headline"
                  : tc.sub
                    ? "Shows under your store name"
                    : "Shows at the top of your store"}
                , and on link previews.
              </p>
            </div>

            <div>
              <Lbl
                hint={
                  fit.adjusted
                    ? tc.dark
                      ? "Lightened so it shows on this dark template"
                      : "Darkened slightly so text stays readable"
                    : "✓ Checked for readability"
                }
              >
                Brand colour
              </Lbl>
              <div className="flex flex-wrap gap-2">
                {palette.map(([n, h]) => (
                  <button
                    key={h}
                    type="button"
                    title={n}
                    aria-label={n}
                    aria-pressed={acc.toLowerCase() === h.toLowerCase()}
                    onClick={() =>
                      setL((l) => ({ ...l, acc: h.toLowerCase() === tc.own.toLowerCase() ? undefined : h }))
                    }
                    className={cn(
                      "size-11 rounded-xl border-2",
                      acc.toLowerCase() === h.toLowerCase()
                        ? "border-ink ring-2 ring-white ring-inset"
                        : "border-transparent",
                    )}
                    style={{ background: h }}
                  />
                ))}
                {/* biome-ignore lint/a11y/noLabelWithoutControl: the colour input is inside on Growth */}
                <label
                  title={growth ? "Any colour" : "Any colour is on Growth"}
                  className={cn(
                    "relative grid size-11 cursor-pointer place-items-center overflow-hidden rounded-xl border-2 border-transparent",
                    !growth && "opacity-70",
                  )}
                  style={{ background: "conic-gradient(red,yellow,lime,cyan,blue,magenta,red)" }}
                >
                  {growth ? (
                    <input
                      type="color"
                      value={acc}
                      onChange={(e) => setL((l) => ({ ...l, acc: e.target.value }))}
                      className="absolute inset-0 cursor-pointer opacity-0"
                    />
                  ) : (
                    <span className="rounded bg-navy px-1 text-[9px] font-bold text-white">Growth</span>
                  )}
                </label>
              </div>
              {tc.dark ? (
                <p className="mt-2 text-xs text-muted">
                  This template has a dark background, so we offer bright colours and lighten any colour that
                  wouldn&apos;t show up.
                </p>
              ) : null}
              {tc.faint ? (
                <p className="mt-2 text-xs text-muted">
                  On this template, buttons stay black by design. Your colour shows on smaller details.
                </p>
              ) : null}
            </div>

            {tc.pro ? (
              <div>
                <Lbl hint="Same products, three looks">Layout style</Lbl>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ["spotlight", "Spotlight", "Big photos, dark"],
                      ["boutique", "Boutique", "Soft and elegant"],
                      ["express", "Express", "Quick list"],
                    ] as const
                  ).map(([k, n, sub]) => {
                    const on = (L.pstyle ?? "spotlight") === k;
                    return (
                      <button
                        key={k}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setL((l) => ({ ...l, pstyle: k === "spotlight" ? undefined : k }))}
                        className={cn(
                          "rounded-xl border p-3 text-left",
                          on ? "border-ink ring-1 ring-ink" : "border-line",
                        )}
                      >
                        <b className="block">{n}</b>
                        <small className="text-xs text-muted">{sub}</small>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <div>
              <Lbl hint={`Tested on ${tpl?.name}`}>Font style</Lbl>
              <div className="grid grid-cols-3 gap-2">
                {tc.fonts.map(([k, n, fam], i) => {
                  const on = (L.font ?? "own") === k;
                  return (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={on}
                      onClick={() =>
                        i > 0 && !growth
                          ? setMsg({ t: "Extra font styles are on the Growth plan.", ok: false })
                          : setL((l) => ({ ...l, font: k === "own" ? undefined : (k as Look["font"]) }))
                      }
                      className={cn(
                        "rounded-xl border p-3 text-left",
                        on ? "border-ink ring-1 ring-ink" : "border-line",
                      )}
                    >
                      <b className="block" style={{ fontFamily: `'${fam}', Georgia, serif` }}>
                        {n}
                      </b>
                      <small className="text-xs text-muted">
                        {fam}
                        {i > 0 && !growth ? " · Growth" : ""}
                      </small>
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <Lbl>Corners</Lbl>
              <Seg
                items={[
                  ["soft", "As designed"],
                  ["sharp", "Sharp"],
                ]}
                val={L.corners ?? "soft"}
                on={(v) => setL((l) => ({ ...l, corners: v === "sharp" ? "sharp" : undefined }))}
              />
            </div>
          </section>

          <section className={zc("banner")} data-shut={shut.includes("banner") ? "" : undefined}>
            <button
              type="button"
              aria-expanded={!shut.includes("banner")}
              onClick={() => toggleShut("banner")}
              className="-mx-5 -mt-5 hidden items-center justify-between px-4 py-[15px] text-left text-base font-bold text-ink lg:flex"
            >
              Banner and announcement
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="size-[18px] fill-none stroke-current stroke-2 transition-transform duration-300 group-data-[shut]:-rotate-90"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="font-bold">Announcement bar</span>
                <Toggle
                  label="Show announcement bar"
                  on={L.ann?.on ?? false}
                  set={(on) => setL((l) => ({ ...l, ann: { on, t: l.ann?.t ?? "" } }))}
                />
              </div>
              <input
                className={input}
                maxLength={80}
                value={L.ann?.t ?? ""}
                placeholder="e.g. Free delivery in Lagos over ₦50,000"
                onChange={(e) => setL((l) => ({ ...l, ann: { on: l.ann?.on ?? true, t: e.target.value } }))}
              />
            </div>
            {!tc.shape && !tc.head ? (
              <p className="rounded-xl bg-sub p-3 text-sm text-muted">
                {tpl?.name} opens straight on your products, so there&apos;s no banner to set up. Pick another
                template if you want a big banner photo.
              </p>
            ) : null}
            {tc.shape ? (
              <>
                <div>
                  <Lbl hint={SHAPE[tc.shape]}>Banner image</Lbl>
                  <div className="flex flex-wrap gap-2">
                    {tc.imgs.map((h, i) => {
                      const url = `/templates/${d.tpl}/img/${h}.webp`;
                      const on = i === 0 ? !L.hero?.img : L.hero?.img === url;
                      return (
                        <button
                          key={h}
                          type="button"
                          aria-pressed={on}
                          onClick={() =>
                            setL((l) => ({
                              ...l,
                              hero: {
                                ...l.hero,
                                img: i === 0 ? undefined : url,
                                fx: undefined,
                                fy: undefined,
                              },
                            }))
                          }
                          className={cn(
                            "size-16 overflow-hidden rounded-xl border-2",
                            on ? "border-ink" : "border-transparent",
                          )}
                        >
                          {/* biome-ignore lint/performance/noImgElement: sample photo */}
                          <img
                            src={`/templates/${d.tpl}/img/${h}${d.tpl === "resort" && h === "banner" ? "" : "-sm"}.webp`}
                            alt=""
                            className="size-full object-cover"
                          />
                        </button>
                      );
                    })}
                    <label className="grid size-16 cursor-pointer place-items-center rounded-xl border border-dashed border-line text-xl text-muted">
                      {busy === "hero" ? "…" : "+"}
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => e.target.files?.[0] && upload(e.target.files[0], "hero")}
                      />
                    </label>
                  </div>
                  {sampleHero ? (
                    <p className="mt-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                      ⚠️ <b>This is a sample photo.</b> Other stores on this template may use it too. Upload
                      your own so buyers know it&apos;s your store.
                    </p>
                  ) : null}
                </div>
                {heroSrc ? (
                  <div>
                    <Lbl hint="Tap the most important part">Photo focus</Lbl>
                    <button
                      type="button"
                      className="relative block max-w-[260px] overflow-hidden rounded-xl"
                      onClick={(e) => {
                        const r = e.currentTarget.getBoundingClientRect();
                        const fx = Math.round(((e.clientX - r.left) / r.width) * 100);
                        const fy = Math.round(((e.clientY - r.top) / r.height) * 100);
                        setL((l) => ({ ...l, hero: { ...l.hero, fx, fy } }));
                      }}
                    >
                      {/* biome-ignore lint/performance/noImgElement: focus picker */}
                      <img src={heroSrc} alt="" className="block max-h-56 w-full object-contain" />
                      <i
                        className="pointer-events-none absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow-[0_0_0_2px_#0A1628]"
                        style={{ left: `${L.hero?.fx ?? 50}%`, top: `${L.hero?.fy ?? 30}%` }}
                      />
                    </button>
                    <p className="mt-1 text-xs text-muted">
                      We keep this spot in view when the photo is cropped to fit phones and computers.
                    </p>
                  </div>
                ) : null}
              </>
            ) : null}
            {tc.hero ? (
              <div>
                <Lbl hint={`Designs that fit ${tpl?.name}`}>Banner style</Lbl>
                <div className="grid grid-cols-2 gap-2">
                  {STYLES.map(([k, n]) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={(L.bstyle ?? "own") === k}
                      onClick={() => setL((l) => ({ ...l, bstyle: k === "own" ? undefined : k }))}
                      className={cn(
                        "rounded-xl border p-3 text-left text-sm font-bold",
                        (L.bstyle ?? "own") === k ? "border-ink ring-1 ring-ink" : "border-line",
                      )}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-muted">
                  {STYLES.find((s) => s[0] === (L.bstyle ?? "own"))?.[2]}
                </p>
              </div>
            ) : null}
            {tc.head ? (
              <>
                <div>
                  <Lbl hint={`${(L.hero?.h ?? "").length}/${tc.hl}`}>Headline</Lbl>
                  <input
                    className={input}
                    maxLength={tc.hl}
                    value={L.hero?.h ?? ""}
                    placeholder="Leave empty to show your store name"
                    onChange={(e) =>
                      setL((l) => ({ ...l, hero: { ...l.hero, h: e.target.value || undefined } }))
                    }
                  />
                </div>
                <div>
                  <Lbl>Button text</Lbl>
                  <input
                    className={input}
                    maxLength={18}
                    value={L.hero?.cta ?? ""}
                    placeholder="Leave empty to keep the template's button"
                    onChange={(e) =>
                      setL((l) => ({ ...l, hero: { ...l.hero, cta: e.target.value || undefined } }))
                    }
                  />
                </div>
              </>
            ) : null}
          </section>

          <section className={zc("sections")} data-shut={shut.includes("sections") ? "" : undefined}>
            <button
              type="button"
              aria-expanded={!shut.includes("sections")}
              onClick={() => toggleShut("sections")}
              className="-mx-5 -mt-5 hidden items-center justify-between px-4 py-[15px] text-left text-base font-bold text-ink lg:flex"
            >
              Homepage sections
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="size-[18px] fill-none stroke-current stroke-2 transition-transform duration-300 group-data-[shut]:-rotate-90"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            {tc.secs.length ? (
              <div className="grid gap-2">
                <Lbl hint={`Sections ${tpl?.name} has`}>Show or hide</Lbl>
                {tc.secs.map(([sel, n]) => (
                  <div
                    key={sel}
                    className="flex items-center justify-between rounded-xl border border-line p-3"
                  >
                    <span className="font-semibold">{n}</span>
                    <Toggle
                      label={`Show ${n}`}
                      on={!L.hide?.[sel]}
                      set={(on) => setL((l) => ({ ...l, hide: { ...l.hide, [sel]: !on } }))}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-xl bg-sub p-3 text-sm text-muted">
                {tpl?.name} shows your products straight after the banner. There are no extra sections to
                switch on or off.
              </p>
            )}
            <p className="rounded-xl bg-sub p-3 text-sm text-muted">
              🔒 Your products, checkout and product quick-view always stay on, so every store takes payment
              the same way.
            </p>
          </section>

          <section className={zc("trust")} data-shut={shut.includes("trust") ? "" : undefined}>
            <button
              type="button"
              aria-expanded={!shut.includes("trust")}
              onClick={() => toggleShut("trust")}
              className="-mx-5 -mt-5 hidden items-center justify-between px-4 py-[15px] text-left text-base font-bold text-ink lg:flex"
            >
              Trust and information
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="size-[18px] fill-none stroke-current stroke-2 transition-transform duration-300 group-data-[shut]:-rotate-90"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            <div className="grid gap-2">
              <Lbl hint={tc.trust ? "This template shows up to 3" : "Only what's true for your store"}>
                Show under your banner
              </Lbl>
              {TRUST.map(([k, n, h]) => (
                <div
                  key={k}
                  className="flex items-center justify-between gap-3 rounded-xl border border-line p-3"
                >
                  <span className="min-w-0">
                    <b className="block text-[15px]">{n}</b>
                    <small className="text-xs text-muted">{h}</small>
                  </span>
                  <Toggle
                    label={`Show ${n}`}
                    on={Boolean(L.trust?.[k])}
                    set={(on) => setL((l) => ({ ...l, trust: { ...l.trust, [k]: on } }))}
                  />
                </div>
              ))}
              {L.trust?.war ? (
                <input
                  className={input}
                  maxLength={40}
                  placeholder="e.g. 6-month warranty on all items"
                  value={L.warT ?? ""}
                  onChange={(e) => setL((l) => ({ ...l, warT: e.target.value || undefined }))}
                />
              ) : null}
            </div>
            <p className="rounded-xl bg-sub p-3 text-sm text-muted">
              ✓ The <b>Verified seller</b> badge can&apos;t be switched on here. It appears by itself once
              KobaCart has checked your ID and bank details.
            </p>
          </section>

          <section className={zc("links")} data-shut={shut.includes("links") ? "" : undefined}>
            <button
              type="button"
              aria-expanded={!shut.includes("links")}
              onClick={() => toggleShut("links")}
              className="-mx-5 -mt-5 hidden items-center justify-between px-4 py-[15px] text-left text-base font-bold text-ink lg:flex"
            >
              Links
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="size-[18px] fill-none stroke-current stroke-2 transition-transform duration-300 group-data-[shut]:-rotate-90"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            <div>
              <Lbl>WhatsApp number</Lbl>
              <input
                className={input}
                inputMode="tel"
                value={d.wa}
                placeholder="0803 000 0000"
                onChange={(e) => setD((x) => ({ ...x, wa: e.target.value }))}
              />
            </div>
            {(
              [
                ["ig", "Instagram", "yourhandle"],
                ["tt", "TikTok", "yourhandle"],
                ["fb", "Facebook page", "facebook.com/yourpage"],
              ] as const
            ).map(([k, n, ph]) => (
              <div key={k}>
                <Lbl>{n}</Lbl>
                <input
                  className={input}
                  value={L.links?.[k] ?? ""}
                  placeholder={ph}
                  onChange={(e) =>
                    setL((l) => ({ ...l, links: { ...l.links, [k]: e.target.value || undefined } }))
                  }
                />
              </div>
            ))}
            <p className="text-xs text-muted">
              These show as buttons at the bottom of your store. Leave one empty to hide it.
            </p>
            <ShareCover
              slug={store.slug}
              tpl={d.tpl}
              look={L}
              name={d.name}
              tag={d.tagline}
              logo={d.logo}
              growth={growth}
              setLook={setL}
              say={(t) => setMsg({ t, ok: false })}
            />
          </section>
        </div>

        <div className={cn("sticky top-4 grid min-w-0 gap-3", mode === "edit" && "hidden lg:grid")}>
          <div className="flex items-center justify-between gap-2">
            <Seg
              items={[
                ["mob", "Mobile"],
                ["desk", "Desktop"],
              ]}
              val={dev}
              on={(v) => setDev(v as "mob" | "desk")}
            />
            <a
              href={store.url}
              target="_blank"
              rel="noopener"
              className="text-sm font-bold text-emerald-deep"
            >
              Open live store ↗
            </a>
          </div>
          <div ref={box} className="min-w-0 overflow-hidden rounded-card border border-line bg-sub p-3">
            <div
              className={cn(
                "relative mx-auto overflow-hidden bg-white",
                dev === "mob"
                  ? "rounded-[28px] border-[10px] border-slate-800"
                  : "rounded-xl border border-line",
              )}
              style={{ width: dev === "mob" ? Math.min(w, 340) + 20 : "100%", height: frameH }}
            >
              <iframe
                ref={fm}
                title="Your store on a phone"
                src={src}
                className={cn("absolute top-0 left-0 origin-top-left border-0", dev !== "mob" && "hidden")}
                style={{ width: 390, height: frameH / scale, transform: `scale(${Math.min(w, 340) / 390})` }}
              />
              <iframe
                ref={fd}
                title="Your store on a computer"
                src={dev === "desk" ? src : "about:blank"}
                className={cn("absolute top-0 left-0 origin-top-left border-0", dev !== "desk" && "hidden")}
                style={{ width: 1366, height: frameH / scale, transform: `scale(${w / 1366})` }}
              />
            </div>
          </div>
          <p className="text-center text-xs text-muted">
            Live preview of your store. Tap around: it works like the real thing.
          </p>
        </div>
      </div>

      {gallery ? (
        // biome-ignore lint/a11y/noStaticElementInteractions: backdrop closes the gallery; Escape also works
        <div
          role="presentation"
          className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4"
          onKeyDown={(e) => e.key === "Escape" && setGallery(false)}
          onClick={(e) => e.target === e.currentTarget && setGallery(false)}
        >
          <div className="max-h-[88vh] w-full max-w-2xl overflow-auto rounded-card bg-surface p-5">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-xl font-extrabold">Template market</h2>
              <button type="button" onClick={() => setGallery(false)} aria-label="Close">
                ✕
              </button>
            </div>
            <p className="mb-3 text-sm text-muted">
              Try any template: nothing changes on your live store until you publish. Your products, name,
              logo and links come with you.
            </p>
            {/* biome-ignore lint/a11y/useSemanticElements: styled custom control with the right ARIA role */}
            <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Show">
              {(
                [
                  ["all", "All"],
                  ["free", "Every plan"],
                  ["growth", "Growth"],
                  ["pro", "Pro Luxury"],
                  ["mine", "On my plan"],
                ] as const
              ).map(([k, l]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={market === k}
                  onClick={() => setMarket(k)}
                  className="rounded-full border border-line px-3 py-1.5 text-[13px] font-semibold text-muted aria-pressed:border-ink aria-pressed:bg-navy-select aria-pressed:text-ink"
                >
                  {l}
                </button>
              ))}
            </div>
            {L.acc ? (
              <label className="mb-3 flex items-center gap-2 rounded-xl border border-line p-3 text-sm font-bold">
                <input
                  type="checkbox"
                  checked={keepAcc}
                  onChange={(e) => setKeepAcc(e.target.checked)}
                  className="size-4"
                />
                Keep my brand colour
                <span className="size-4 rounded" style={{ background: L.acc }} />
                <small className="font-medium text-muted">
                  Untick to use each template&apos;s own colour
                </small>
              </label>
            ) : null}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {templates
                .filter((t) =>
                  market === "all"
                    ? true
                    : market === "mine"
                      ? t.access === "included" || t.access === "owned"
                      : t.tier === market,
                )
                .map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => (t.id === d.tpl ? setGallery(false) : switchTpl(t.id))}
                    className={cn(
                      "relative rounded-xl border p-2 text-left",
                      t.id === d.tpl ? "border-ink ring-1 ring-ink" : "border-line",
                    )}
                  >
                    {/* biome-ignore lint/performance/noImgElement: template thumbnail */}
                    <img
                      src={templateThumb(t.id, "phone")}
                      alt=""
                      loading="lazy"
                      className="aspect-[3/4] w-full rounded-lg object-cover object-top"
                    />
                    <b className="mt-2 block truncate text-sm">{t.name}</b>
                    <small className="block text-xs text-muted">{t.look}</small>
                    <small className="mt-1 block text-[11.5px] leading-snug text-muted">
                      {t.tier === "free"
                        ? "Free on every plan"
                        : t.tier === "growth"
                          ? `Growth · included, or ${naira(t.price)} on Starter`
                          : `Pro Luxury · included, or ${naira(t.price)} on Growth`}
                    </small>
                    <em
                      className={cn(
                        "mt-1.5 inline-block rounded-md px-2 py-0.5 text-[11.5px] font-bold not-italic",
                        t.id === d.tpl || t.access === "included" || t.access === "owned"
                          ? "bg-emerald/15 text-emerald-deep"
                          : t.access === "buy" && canBuyTemplates
                            ? "bg-ink text-white"
                            : "bg-sub text-muted",
                      )}
                    >
                      {t.id === d.tpl
                        ? "Current"
                        : t.access === "owned"
                          ? "Owned"
                          : t.access === "included"
                            ? "Included"
                            : t.access === "buy" && canBuyTemplates
                              ? `Buy ${naira(t.price)}`
                              : t.tier === "pro"
                                ? "Needs Pro"
                                : "Needs Growth"}
                    </em>
                    {t.tier !== "free" ? (
                      <em
                        className={cn(
                          "absolute top-3 left-3 rounded px-2 py-0.5 text-[11px] font-bold not-italic",
                          t.tier === "pro" ? "bg-[#1F2937] text-[#F5D9A6]" : "bg-navy-select text-ink",
                        )}
                      >
                        {TIER_NAME[t.tier]}
                      </em>
                    ) : null}
                  </button>
                ))}
            </div>
          </div>
        </div>
      ) : null}

      {buyTpl ? (
        // biome-ignore lint/a11y/noStaticElementInteractions: backdrop closes the dialog; keyboard users have Escape and the close button
        <div
          role="presentation"
          className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4"
          onClick={(e) => e.target === e.currentTarget && setBuyTpl(null)}
          onKeyDown={(e) => e.key === "Escape" && setBuyTpl(null)}
        >
          <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-card bg-surface p-5">
            <h2 className="text-xl font-extrabold">{buyTpl.name}</h2>
            <p className="mt-1 text-sm text-muted">
              A {TIER_NAME[buyTpl.tier]} template.{" "}
              {buyTpl.access === "buy"
                ? "Buy it once and keep it, or get it with a plan."
                : "It comes with Pro Brand."}
            </p>
            <div className="mt-4 grid gap-2">
              {buyTpl.access === "buy" ? (
                <button
                  type="button"
                  disabled={!canBuyTemplates}
                  onClick={() => {
                    setCheckoutTpl(buyTpl);
                    setBuyTpl(null);
                  }}
                  className="flex items-center justify-between gap-3 rounded-xl border border-line p-3.5 text-left hover:border-ink disabled:opacity-60"
                >
                  <span>
                    <b className="block">Buy this template</b>
                    <small className="text-[13px] text-muted">
                      {canBuyTemplates
                        ? "Yours to keep, on all your stores, even if you change plans."
                        : "Coming soon"}
                    </small>
                  </span>
                  <b className="whitespace-nowrap">{naira(buyTpl.price)}</b>
                </button>
              ) : null}
              <a
                href="/dashboard/billing"
                className="flex items-center justify-between gap-3 rounded-xl border border-line p-3.5 hover:border-ink"
              >
                <span>
                  <b className="block">Upgrade to {buyTpl.tier === "pro" ? "Pro Brand" : "Growth"}</b>
                  <small className="text-[13px] text-muted">
                    {buyTpl.tier === "pro"
                      ? "Every template included, and more."
                      : "Every Growth template included, and more."}
                  </small>
                </span>
                <span aria-hidden>›</span>
              </a>
            </div>
            <p className="mt-3 text-xs text-muted">
              If you later move to a plan that includes it, there’s no refund for the purchase.
            </p>
          </div>
        </div>
      ) : null}
      {checkoutTpl ? (
        <Checkout
          title={`Buy ${checkoutTpl.name}`}
          items={[{ kind: "TEMPLATE", id: checkoutTpl.id }]}
          note="One-time payment. The template belongs to your account and works on all your stores."
          onClose={() => setCheckoutTpl(null)}
          onPaid={() => {
            const id = checkoutTpl.id;
            setTemplates((ts) => ts.map((t) => (t.id === id ? { ...t, access: "owned" } : t)));
            setCheckoutTpl(null);
            setMsg({ t: `${checkoutTpl.name} is yours. Tap Save & publish to put it live.`, ok: true });
          }}
        />
      ) : null}

      {confirmReset ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-card bg-surface p-5">
            <h2 className="text-xl font-extrabold">Reset to the original design?</h2>
            <p className="mt-2 text-sm text-muted">
              {tpl?.name} goes back to the way it was designed: its own colour, font, corners, banner photo,
              banner style and sections.
            </p>
            <p className="mt-2 text-sm">
              Your store name, logo, headline, announcement, trust details, links and products stay as they
              are. Nothing changes on your live store until you press <b>Save &amp; publish</b>.
            </p>
            <button
              type="button"
              className="mt-4 h-11 w-full rounded-button bg-emerald font-bold text-white"
              onClick={() => {
                setL((l) => {
                  const n: Look = { ...l };
                  for (const k of RESET_KEYS) delete n[k];
                  if (n.hero) n.hero = { ...n.hero, img: undefined, fx: undefined, fy: undefined };
                  return n;
                });
                setConfirmReset(false);
                setMsg({
                  t: `${tpl?.name} is back to its original design. Publish to make it live.`,
                  ok: true,
                });
              }}
            >
              Yes, reset the design
            </button>
            <button
              type="button"
              className="mt-2 h-11 w-full rounded-button border border-line font-bold"
              onClick={() => setConfirmReset(false)}
            >
              Keep my changes
            </button>
          </div>
        </div>
      ) : null}
    </main>
  );
}
