"use client";

import { useEffect, useRef, useState } from "react";

/** Dashboard look: light, dark or same as the device. Saved on this device. */
export const THEME_KEY = "sabicart_theme";
type Pref = "light" | "dark" | "system";

/** Runs in <head> before the page draws, so there's no flash of the wrong colours. */
export const themeBootScript = `(()=>{try{var p=localStorage.getItem("${THEME_KEY}")||"light",d=p==="dark"||(p==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light"}catch(e){}})()`;

function apply(p: Pref) {
  const dark = p === "dark" || (p === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}

const ICON: Record<Pref, string> = {
  light:
    "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  dark: "M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10Z",
  system: "M3 4h18v12H3zM8 20h8M12 16v4",
};
const Icon = ({ p }: { p: Pref }) => (
  <svg
    viewBox="0 0 24 24"
    className="size-[18px]"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d={ICON[p]} />
  </svg>
);

export function ThemeMenu({ up = false, big = false }: { up?: boolean; big?: boolean }) {
  const [pref, setPref] = useState<Pref>("light");
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let p: Pref = "light";
    try {
      p = (localStorage.getItem(THEME_KEY) as Pref) || "light";
    } catch {}
    setPref(p);
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const on = () => {
      let cur: Pref = "light";
      try {
        cur = (localStorage.getItem(THEME_KEY) as Pref) || "light";
      } catch {}
      if (cur === "system") apply("system");
    };
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    addEventListener("click", close);
    return () => removeEventListener("click", close);
  }, [open]);
  const choose = (p: Pref) => {
    setPref(p);
    try {
      localStorage.setItem(THEME_KEY, p);
    } catch {}
    apply(p);
    setOpen(false);
  };
  return (
    <span ref={box} className="relative inline-flex">
      <button
        type="button"
        aria-label="Light or dark mode"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`grid place-items-center border border-line bg-surface text-ink hover:bg-sub ${big ? "size-11 rounded-xl" : "size-9 rounded-button"}`}
      >
        <Icon p={pref} />
      </button>
      {open ? (
        <span
          role="menu"
          className={`absolute right-0 z-50 grid min-w-[210px] rounded-card border border-line bg-surface p-1.5 shadow-xl ${up ? "bottom-full mb-2" : "top-full mt-2"}`}
        >
          {(
            [
              ["light", "Light"],
              ["dark", "Dark"],
              ["system", "Same as my device"],
            ] as const
          ).map(([k, n]) => (
            <button
              key={k}
              type="button"
              role="menuitemradio"
              aria-checked={pref === k}
              onClick={() => choose(k)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-ink hover:bg-sub aria-checked:bg-sub"
            >
              <Icon p={k} />
              <span className="flex-1">{n}</span>
              {pref === k ? <span className="font-extrabold text-emerald">✓</span> : null}
            </button>
          ))}
        </span>
      ) : null}
    </span>
  );
}
