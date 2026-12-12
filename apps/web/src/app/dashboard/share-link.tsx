"use client";

import { cn } from "@sabicart/ui";
import { useState } from "react";

function copyText(text: string) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
  const t = document.createElement("textarea");
  t.value = text;
  t.style.position = "fixed";
  t.style.opacity = "0";
  document.body.appendChild(t);
  t.select();
  document.execCommand("copy");
  t.remove();
  return Promise.resolve();
}

export { copyText };

/** Copy a store or product link, or open the phone's share sheet (WhatsApp, Instagram, TikTok…). */
export function ShareLink({
  url,
  title,
  text,
  compact = false,
  className,
}: {
  url: string;
  title: string;
  /** The message sent with the link, e.g. "Ìfẹ́ Ankara Two-Piece · ₦55,000 · Kemi Fashion". */
  text?: string;
  compact?: boolean;
  className?: string;
}) {
  const msg = text ?? title;
  const [copied, setCopied] = useState(false);
  const canShare = typeof navigator !== "undefined" && "share" in navigator;
  const copy = () =>
    copyText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  const base = compact
    ? "inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 text-[12.5px] font-bold transition hover:border-slate-400"
    : "inline-flex h-10 items-center gap-1.5 rounded-button border border-line bg-surface px-3.5 text-sm font-bold transition hover:border-slate-400";
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      <button type="button" onClick={copy} className={cn(base, copied && "border-emerald text-emerald-deep")}>
        {copied ? "✓ Copied" : "Copy link"}
      </button>
      {canShare ? (
        <button
          type="button"
          onClick={() => navigator.share({ title, text: msg, url }).catch(() => {})}
          className={base}
        >
          Share
        </button>
      ) : (
        <a
          href={`https://wa.me/?text=${encodeURIComponent(`${msg}\n${url}`)}`}
          target="_blank"
          rel="noopener"
          className={base}
        >
          WhatsApp
        </a>
      )}
    </div>
  );
}
