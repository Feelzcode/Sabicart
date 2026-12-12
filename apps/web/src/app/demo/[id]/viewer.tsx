"use client";

import { cn } from "@sabicart/ui";
import { useEffect, useState } from "react";

/** Template demo, like the site preview: the store in a phone or desktop frame, with "Use this template". */
export function DemoViewer({
  id,
  name,
  sub,
  others,
  views,
  locked,
}: {
  id: string;
  name: string;
  sub: string;
  others: { id: string; name: string }[];
  /** Pro demos: storefront, product page and share cards. */
  views?: { label: string; src: string; desktop?: boolean }[];
  /** Shown instead of "Use this template" when sellers can't pick it yet. */
  locked?: string;
}) {
  const [dev, setDev] = useState<"phone" | "desktop">("phone");
  const [view, setView] = useState(0);
  const [small, setSmall] = useState(false);
  useEffect(() => {
    const m = matchMedia("(max-width: 760px)");
    const f = () => setSmall(m.matches);
    f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  const src = views ? (views[view]?.src ?? views[0]?.src ?? "") : `/templates/${id}/index.html`;
  const use = () => {
    try {
      localStorage.setItem("sc_tpl", id);
    } catch {}
    location.href = `/login?${new URLSearchParams({ next: "/onboarding" })}`;
  };
  const phone = dev === "phone" && !small;
  return (
    <div className="flex h-dvh flex-col bg-[#EEF2F7]">
      <header className="flex flex-none flex-wrap items-center gap-3 border-b border-line bg-white px-3 py-2.5 sm:px-4">
        <a
          href="/#templates"
          aria-label="Back to templates"
          className="grid size-11 flex-none place-items-center rounded-xl border border-line text-xl"
        >
          ←
        </a>
        <div className="min-w-0 flex-1">
          <b className="block truncate text-[17px] font-extrabold">{name}</b>
          <small className="block truncate text-[13px] text-muted">{sub}</small>
        </div>
        {views ? (
          <span className="order-last flex w-full overflow-x-auto rounded-xl bg-sub p-1 lg:order-none lg:w-auto">
            {views.map((v, k) => (
              <button
                key={v.label}
                type="button"
                aria-pressed={view === k}
                onClick={() => {
                  setView(k);
                  if (v.desktop) setDev("desktop");
                }}
                className="whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold text-muted aria-pressed:bg-white aria-pressed:text-ink aria-pressed:shadow"
              >
                {v.label}
              </button>
            ))}
          </span>
        ) : null}
        <span className="hidden rounded-xl bg-sub p-1 md:inline-flex">
          {(["phone", "desktop"] as const).map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={dev === d}
              onClick={() => setDev(d)}
              className="rounded-lg px-3.5 py-1.5 text-sm font-semibold text-muted aria-pressed:bg-white aria-pressed:text-ink aria-pressed:shadow"
            >
              {d === "phone" ? "Phone" : "Desktop"}
            </button>
          ))}
        </span>
        <a
          href={src}
          target="_blank"
          rel="noopener"
          aria-label="Open in a new tab"
          className="hidden size-11 flex-none place-items-center rounded-xl border border-line text-[#1769E8] sm:grid"
        >
          <svg
            viewBox="0 0 24 24"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
          </svg>
          <span className="sr-only">Open in a new tab</span>
        </a>
        <button
          type="button"
          onClick={use}
          disabled={Boolean(locked)}
          title={locked ? "Pro industry storefronts can't power a seller's store yet" : undefined}
          className="h-11 flex-none rounded-button bg-emerald px-4 text-[15px] font-bold text-white disabled:bg-slate-300 disabled:text-slate-700 sm:px-6"
        >
          {locked ?? "Use this template"}
        </button>
      </header>
      <main className={cn("relative flex min-h-0 flex-1 justify-center", phone ? "overflow-auto py-5" : "")}>
        {phone ? (
          <div className="h-[min(820px,calc(100dvh-120px))] w-[420px] flex-none rounded-[46px] bg-[#0B0F17] p-[11px] shadow-2xl">
            <iframe title={`${name} demo`} src={src} className="size-full rounded-[36px] bg-white" />
          </div>
        ) : (
          <iframe title={`${name} demo`} src={src} className="size-full border-0 bg-white" />
        )}
        <nav aria-label="Other templates" className="absolute bottom-4 left-4 hidden gap-2 lg:flex">
          <details className="relative">
            <summary className="cursor-pointer list-none rounded-full bg-navy px-4 py-2.5 text-sm font-bold text-white shadow-lg">
              <span className="mr-2 inline-block size-2 rounded-full bg-emerald" />
              More templates
            </summary>
            <div className="absolute bottom-12 left-0 grid w-60 gap-0.5 rounded-xl bg-white p-2 shadow-xl">
              {others.map((o) => (
                <a
                  key={o.id}
                  href={`/demo/${o.id}`}
                  className="rounded-lg px-3 py-2 text-sm font-semibold hover:bg-sub"
                >
                  {o.name}
                </a>
              ))}
            </div>
          </details>
        </nav>
      </main>
    </div>
  );
}
