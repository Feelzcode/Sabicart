"use client";

import { useEffect, useState } from "react";

/**
 * Login side panel: real seller quotes (shared with their permission), each beside a card for their
 * store and the KobaCart template it uses. Swap in a picture of the seller's own storefront when they send one.
 */
const SLIDES = [
  {
    id: "resort",
    pos: "50% 88%",
    store: "DAngels Drip",
    line: "Built on the Ìmọ́lẹ̀ Resort template",
    quote:
      "I used to spend my evenings replying “How much?” and sending the same pictures again and again. Now I post one link, and buyers check prices and sizes themselves before they message me.",
    who: "Emeka Nelson",
    what: "Fashion · Enugu",
  },
  {
    id: "food",
    pos: "50% 32%",
    store: "Frances Bakes",
    line: "Built on the Mama Tòkunbọ̀ Kitchen template",
    quote:
      "Orders used to get buried in my chats, and I’d have to ask for the date, size and flavour one by one. With KobaCart, the details arrive together, so I can get on with baking.",
    who: "Uchenna Frances",
    what: "Cakes & pastries · Anambra",
  },
  {
    id: "jewellery",
    pos: "50% 32%",
    store: "Moreni Gem",
    line: "Built on the Ọ̀ṣọ́ Fine Jewellery template",
    quote:
      "My products looked scattered on my status and disappeared after a day. Now I have a clean store I can share anywhere, and customers can find what they want without scrolling through old posts.",
    who: "Moreni",
    what: "Jewellery · Lagos",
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
      <p className="absolute top-12 left-12 text-sm font-semibold text-emerald">
        KobaCart · AdharaEdu Tech Solutions Limited
      </p>
      <div className="relative grid max-w-lg">
        {SLIDES.map((s, k) => (
          <figure
            key={s.id}
            aria-hidden={k !== i}
            className={`col-start-1 row-start-1 transition-all duration-700 ease-[var(--ease-out)] ${k === i ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"}`}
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
                  className="h-32 w-28 flex-none rounded-xl bg-slate-100 object-cover"
                  style={{ objectPosition: s.pos }}
                />
                <div className="min-w-0 flex-1">
                  <b className="block truncate text-lg font-extrabold">{s.store}</b>
                  <small className="mt-1 block text-[13px] leading-snug text-slate-500">{s.line}</small>
                  <a
                    href={`/demo/${s.id}`}
                    tabIndex={k === i ? 0 : -1}
                    className="mt-4 flex h-10 items-center justify-center rounded-xl bg-emerald text-sm font-bold text-white"
                  >
                    See the template
                  </a>
                </div>
              </div>
            </div>
            <span className="mt-9 block text-6xl leading-none text-emerald">“</span>
            <blockquote className="text-[22px] font-bold leading-snug xl:text-2xl">{s.quote}</blockquote>
            <figcaption className="mt-4 text-sm text-slate-300">
              <b className="text-white">{s.who}</b> · {s.what}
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
        Words from KobaCart sellers. Pictures show the template each store uses.
      </p>
    </aside>
  );
}
