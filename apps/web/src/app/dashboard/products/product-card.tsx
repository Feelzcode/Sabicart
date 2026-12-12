"use client";

import { useOptimistic, useState, useTransition } from "react";
import { copyText } from "../share-link";
import { setVisible } from "./actions";

/** Product card, as in the preview: photo, category, name, price and stock, show switch, Details · Link · Share. */
export function ProductCard(p: {
  id: string;
  name: string;
  category: string;
  price: string;
  priceMajor: number;
  stock: number;
  visible: boolean;
  needsDescription: boolean;
  image: string | null;
  url: string;
  storeName: string;
}) {
  const [on, setOn] = useOptimistic(p.visible);
  const [, start] = useTransition();
  const [copied, setCopied] = useState(false);
  const act =
    "grid h-9 flex-1 place-items-center rounded-[10px] border border-line bg-canvas text-[12.5px] font-bold text-ink transition hover:border-emerald hover:text-emerald";
  const share = () => {
    const text = `${p.name} · ${p.price} · ${p.storeName}`;
    if (typeof navigator !== "undefined" && "share" in navigator)
      navigator.share({ title: p.name, text, url: p.url }).catch(() => {});
    else window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${p.url}`)}`, "_blank", "noopener");
  };
  return (
    <article className="group overflow-hidden rounded-[18px] border border-line bg-surface transition duration-[350ms] ease-[var(--ease-out)] hover:-translate-y-1 hover:shadow-[0_20px_40px_rgba(15,23,42,.1)] motion-reduce:hover:translate-y-0">
      <a href={`/dashboard/products/${p.id}`} className="block overflow-hidden" tabIndex={-1}>
        {p.image ? (
          // biome-ignore lint/performance/noImgElement: Cloudinary already resizes
          <img
            src={p.image}
            alt=""
            loading="lazy"
            className={`aspect-[4/3] w-full object-cover object-[50%_20%] transition duration-[600ms] ease-[var(--ease-out)] group-hover:scale-[1.04] ${on ? "" : "opacity-55 grayscale-[.4]"}`}
          />
        ) : (
          <i className="m-2.5 grid aspect-[4/3] place-items-center rounded-xl bg-sub text-[13px] font-bold not-italic text-muted">
            No photo yet
          </i>
        )}
      </a>
      <div className="px-3.5 py-3">
        <span className="mb-0.5 inline-block text-[11.5px] font-bold uppercase tracking-[.04em] text-muted">
          {p.category}
        </span>
        <h3 className="text-[15.5px] font-bold leading-snug">
          <a href={`/dashboard/products/${p.id}`} className="hover:underline">
            {p.name}
          </a>
        </h3>
        {p.needsDescription ? (
          <span className="mt-1 mb-0.5 inline-block rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[11.5px] font-bold text-[#92400E]">
            Add a description
          </span>
        ) : null}
        <div className="mt-1 mb-2.5 flex items-center justify-between gap-2 text-[13.5px] text-muted">
          <span>
            <b className="text-ink">{p.price}</b> ·{" "}
            {p.stock <= 3 ? <span className="text-[#D97706]">{p.stock} left</span> : `${p.stock} in stock`}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-label="Show on store"
            onClick={() =>
              start(async () => {
                setOn(!on);
                await setVisible(p.id, !on);
              })
            }
            className={`relative h-[26px] w-11 flex-none rounded-[13px] border-0 transition-colors ${on ? "bg-emerald" : "bg-line"}`}
          >
            <span
              className={`absolute top-[3px] left-[3px] size-5 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,.2)] transition-transform ${on ? "translate-x-[18px]" : ""}`}
            />
          </button>
        </div>
        <div className="flex gap-1.5">
          <a href={`/dashboard/products/${p.id}`} className={act}>
            Details
          </a>
          <button
            type="button"
            className={act}
            onClick={() =>
              copyText(p.url).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1600);
              })
            }
          >
            {copied ? "✓ Copied" : "Link"}
          </button>
          <button type="button" className={act} onClick={share}>
            Share
          </button>
        </div>
      </div>
    </article>
  );
}
