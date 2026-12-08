"use client";

import { useOptimistic, useTransition } from "react";
import { ShareLink } from "../share-link";
import { setVisible } from "./actions";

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
  return (
    <article className="flex flex-col overflow-hidden rounded-card border border-line bg-surface transition duration-300 ease-[var(--ease-out)] hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(15,23,42,.07)]">
      <a href={`/dashboard/products/${p.id}`} className="block aspect-square bg-sub">
        {p.image ? (
          // biome-ignore lint/performance/noImgElement: Cloudinary already resizes
          <img
            src={p.image}
            alt=""
            loading="lazy"
            className={`size-full object-cover transition ${on ? "" : "opacity-50 grayscale"}`}
          />
        ) : (
          <span className="grid size-full place-items-center text-sm text-muted">No photo</span>
        )}
      </a>
      <div className="flex flex-1 flex-col gap-0.5 p-3">
        <span className="text-[11px] font-bold uppercase tracking-wide text-muted">{p.category}</span>
        <a href={`/dashboard/products/${p.id}`} className="font-bold leading-snug hover:underline">
          {p.name}
        </a>
        {p.needsDescription ? (
          <span className="mt-1 self-start rounded-full bg-amber-100 px-2 py-0.5 text-[11.5px] font-bold text-amber-800">
            Add a description
          </span>
        ) : null}
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <span className="text-sm">
            <b>{p.price}</b> ·{" "}
            <span className={p.stock <= 3 ? "text-amber-600" : "text-muted"}>
              {p.stock <= 3 ? `${p.stock} left` : `${p.stock} in stock`}
            </span>
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-label={on ? "Showing on your store. Tap to hide" : "Hidden. Tap to show"}
            onClick={() =>
              start(async () => {
                setOn(!on);
                await setVisible(p.id, !on);
              })
            }
            className={`relative h-6 w-11 flex-none rounded-full transition-colors ${on ? "bg-emerald" : "bg-slate-300"}`}
          >
            <span
              className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`}
            />
          </button>
        </div>
        {on ? (
          <ShareLink
            url={p.url}
            title={p.name}
            text={`${p.name} · ${p.price} · ${p.storeName}`}
            compact
            className="mt-2"
          />
        ) : null}
      </div>
    </article>
  );
}
