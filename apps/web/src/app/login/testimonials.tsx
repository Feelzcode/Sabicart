"use client";

import { useEffect, useState } from "react";

/**
 * Login side panel: a storefront card and a quote that slide together.
 * Stores are KobaCart's demo templates and the quotes are samples, labelled as such,
 * until real sellers agree to share their store and words.
 */
const SLIDES = [
  {
    id: "atelier",
    store: "Àṣà Atelier",
    line: "Ankara two-piece · ₦55,000",
    quote:
      "I used to answer “how much?” all day. Now I post the link on my Status and orders come in already paid.",
    who: "Fashion seller · Lagos",
  },
  {
    id: "beauty",
    store: "Dàn Beauty",
    line: "Glow Routine Trio · ₦24,500",
    quote: "Buyers pick their shade and delivery area themselves. I just pack and send.",
    who: "Beauty seller · Abuja",
  },
  {
    id: "food",
    store: "Mama Tòkunbọ̀ Kitchen",
    line: "Party Jollof Rice · ₦5,500",
    quote:
      "Card, transfer or WhatsApp, buyers choose. I see every order in one place, even on a busy Saturday.",
    who: "Food seller · Ibadan",
  },
] as const;

export function Testimonials() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % SLIDES.length), 6000);
    return () => clearInterval(t);
  }, []);
  return (
    <aside className="relative hidden overflow-hidden bg-[radial-gradient(120%_90%_at_100%_0%,#1C3358_0%,#0A1628_60%)] p-12 text-white lg:flex lg:flex-col lg:justify-center">
      <div className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-emerald/20 blur-3xl" />
      <p className="absolute top-12 left-12 text-sm font-semibold text-emerald">KobaCart by Sabi Hustle</p>
      <div className="relative min-h-[460px] max-w-lg">
        {SLIDES.map((s, k) => (
          <figure
            key={s.id}
            aria-hidden={k !== i}
            className={`absolute inset-x-0 top-0 transition-all duration-700 ease-[var(--ease-out)] ${k === i ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"}`}
          >
            <div className="w-[min(100%,430px)] overflow-hidden rounded-2xl bg-white text-ink shadow-2xl">
              <div className="flex items-center gap-1.5 border-b border-slate-100 px-4 py-3">
                <i className="size-2.5 rounded-full bg-[#FF5F57]" />
                <i className="size-2.5 rounded-full bg-[#FEBC2E]" />
                <i className="size-2.5 rounded-full bg-[#28C840]" />
                <span className="ml-3 h-3.5 flex-1 rounded-full bg-slate-100" />
              </div>
              <div className="flex gap-4 p-4">
                {/* biome-ignore lint/performance/noImgElement: small static screenshot */}
                <img
                  src={`/templates/${s.id}-home.webp`}
                  alt=""
                  className="h-32 w-28 flex-none rounded-xl bg-slate-100 object-cover object-[50%_32%]"
                />
                <div className="min-w-0 flex-1">
                  <b className="block truncate text-lg font-extrabold">{s.store}</b>
                  <small className="mt-1 block truncate text-sm text-slate-500">{s.line}</small>
                  <a
                    href={`/demo/${s.id}`}
                    tabIndex={k === i ? 0 : -1}
                    className="mt-4 flex h-10 items-center justify-center rounded-xl bg-emerald text-sm font-bold text-white"
                  >
                    View demo store
                  </a>
                </div>
              </div>
            </div>
            <span className="mt-9 block text-6xl leading-none text-emerald">“</span>
            <blockquote className="text-[26px] font-bold leading-snug">{s.quote}</blockquote>
            <figcaption className="mt-4 text-sm text-slate-300">
              {s.who} <span className="text-slate-400">· sample</span>
            </figcaption>
          </figure>
        ))}
      </div>
      <div className="relative mt-6 flex gap-2">
        {SLIDES.map((s, k) => (
          <button
            key={s.id}
            type="button"
            aria-label={`Show ${s.store}`}
            onClick={() => setI(k)}
            className={`h-1.5 rounded-full transition-all ${k === i ? "w-10 bg-emerald" : "w-6 bg-white/25"}`}
          />
        ))}
      </div>
      <p className="relative mt-6 text-xs text-slate-400">
        Demo stores and sample quotes. Real seller stories coming soon.
      </p>
    </aside>
  );
}
