"use client";

import { cn } from "@sabicart/ui";
import { usePathname } from "next/navigation";

const ITEMS = [
  ["/admin", "Overview"],
  ["/admin/stores", "All stores"],
  ["/admin/subscriptions", "Subscriptions"],
  ["/admin/prices", "Prices & switches"],
  ["/admin/templates", "Templates"],
  ["/admin/trust", "Trust & Safety"],
  ["/admin/imports", "Imports"],
  ["/admin/verification", "Verification"],
  ["/admin/payouts", "Payouts"],
  ["/admin/settings", "Site settings"],
] as const;

export function AdminNav({
  mobile = false,
  held = 0,
  cases = 0,
}: {
  mobile?: boolean;
  held?: number;
  cases?: number;
}) {
  const path = usePathname();
  const on = (h: string) => (h === "/admin" ? path === h : path.startsWith(h));
  const badge = (h: string) => {
    const n = h === "/admin/verification" ? held : h === "/admin/trust" ? cases : 0;
    return n ? (
      <em className="ml-auto rounded-full bg-amber-400 px-2 text-xs font-bold not-italic text-black">{n}</em>
    ) : null;
  };
  if (mobile)
    return (
      <nav className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:hidden" aria-label="Admin sections">
        {ITEMS.map(([h, l]) => (
          <a
            key={h}
            href={h}
            aria-current={on(h)}
            className="flex flex-none items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-2 text-sm font-semibold aria-[current=true]:border-navy aria-[current=true]:bg-navy aria-[current=true]:text-white"
          >
            {l}
            {badge(h)}
          </a>
        ))}
      </nav>
    );
  return (
    <nav className="grid gap-0.5" aria-label="Admin sections">
      {ITEMS.map(([h, l]) => (
        <a
          key={h}
          href={h}
          className={cn(
            "flex items-center rounded-lg px-3 py-2.5 text-[14.5px] font-semibold transition",
            on(h)
              ? "bg-emerald/15 text-white shadow-[inset_3px_0_0_#10B981]"
              : "text-slate-300 hover:bg-white/5 hover:text-white",
          )}
        >
          {l}
          {badge(h)}
        </a>
      ))}
    </nav>
  );
}
