"use client";

import type { TemplateTier } from "@sabicart/core";
import { cn } from "@sabicart/ui";
import { useOptimistic, useTransition } from "react";
import { setTemplate } from "../actions";

export function TemplateCard(p: {
  id: string;
  name: string;
  look: string;
  uses: number;
  on: boolean;
  tier: TemplateTier;
}) {
  const [s, set] = useOptimistic({ on: p.on, tier: p.tier });
  const [, start] = useTransition();
  const save = (patch: { on?: boolean; tier?: TemplateTier }) =>
    start(async () => {
      set({ ...s, ...patch });
      await setTemplate(p.id, patch);
    });
  return (
    <article
      className={cn(
        "overflow-hidden rounded-card border border-line bg-surface transition hover:-translate-y-0.5 hover:shadow-[0_12px_26px_rgba(15,23,42,.07)]",
        !s.on && "opacity-60",
      )}
    >
      <a
        href={`/templates/${p.id}/index.html`}
        target="_blank"
        rel="noopener"
        className="block aspect-video overflow-hidden bg-sub"
      >
        {/* biome-ignore lint/performance/noImgElement: static screenshot */}
        <img
          src={`/templates/${p.id}-desk.webp`}
          alt={`${p.name} preview`}
          className="size-full object-cover object-top"
        />
      </a>
      <div className="p-3.5">
        <b className="block">{p.name}</b>
        <small className="text-[12.5px] text-muted">
          {p.look} · {p.uses} store{p.uses === 1 ? "" : "s"}
        </small>
        <div className="mt-3 grid gap-2">
          <fieldset className="flex gap-1 rounded-lg border border-line bg-sub p-0.5">
            <legend className="sr-only">Template tier</legend>
            {(["free", "growth", "pro"] as const).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={s.tier === t}
                onClick={() => save({ tier: t })}
                className="flex-1 whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold text-muted aria-pressed:bg-navy-select aria-pressed:text-ink aria-pressed:shadow-[inset_0_0_0_1px_#0A1628]"
              >
                {t === "free" ? "Every plan" : t === "growth" ? "Growth" : "Pro Luxury"}
              </button>
            ))}
          </fieldset>
          <button
            type="button"
            role="switch"
            aria-checked={s.on}
            aria-label={`${p.name} available to sellers`}
            onClick={() => save({ on: !s.on })}
            className="flex items-center gap-2 text-xs font-semibold text-muted"
          >
            <span
              className={cn(
                "relative h-6 w-11 rounded-full transition-colors",
                s.on ? "bg-emerald" : "bg-slate-300",
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 size-5 rounded-full bg-white shadow transition-all",
                  s.on ? "left-[22px]" : "left-0.5",
                )}
              />
            </span>
            {s.on ? "On" : "Off"}
          </button>
        </div>
      </div>
    </article>
  );
}
