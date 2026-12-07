"use client";

import { useEffect, useState } from "react";

// Sample quotes until real seller testimonials are collected.
const QUOTES = [
  [
    "I used to answer “how much?” all day. Now I post the link on my Status and orders come in already paid.",
    "Fashion seller · Lagos",
  ],
  ["Buyers pick their size and delivery area themselves. I just pack and send.", "Beauty seller · Abuja"],
  ["Card, transfer or WhatsApp, buyers choose. I see every order in one place.", "Food seller · Ibadan"],
] as const;

export function Testimonials() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % QUOTES.length), 5500);
    return () => clearInterval(t);
  }, []);
  return (
    <aside className="relative hidden overflow-hidden bg-[radial-gradient(120%_90%_at_100%_0%,#1C3358_0%,#0A1628_60%)] p-12 text-white lg:flex lg:flex-col lg:justify-end">
      <div className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-emerald/20 blur-3xl" />
      <p className="mb-auto text-sm font-semibold text-emerald">SabiCart by Sabi Hustle</p>
      <div className="relative min-h-56">
        {QUOTES.map(([q, who], k) => (
          <figure
            key={who}
            className={`absolute inset-x-0 bottom-0 transition-all duration-700 ease-[var(--ease-out)] ${k === i ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"}`}
          >
            <span className="text-6xl leading-none text-emerald">“</span>
            <blockquote className="text-2xl font-semibold leading-snug">{q}</blockquote>
            <figcaption className="mt-4 text-sm text-slate-300">{who} (sample)</figcaption>
          </figure>
        ))}
      </div>
      <div className="mt-8 flex gap-2">
        {QUOTES.map(([, who], k) => (
          <button
            key={who}
            type="button"
            aria-label={`Show quote ${k + 1}`}
            onClick={() => setI(k)}
            className={`h-1.5 rounded-full transition-all ${k === i ? "w-8 bg-white" : "w-3 bg-white/30"}`}
          />
        ))}
      </div>
    </aside>
  );
}
