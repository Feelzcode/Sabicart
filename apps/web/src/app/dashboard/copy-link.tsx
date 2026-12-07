"use client";

import { useState } from "react";

export function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-button border border-line bg-sub p-1.5 pl-3">
      <span className="flex-1 truncate font-mono text-sm font-semibold">
        {url.replace(/^https?:\/\//, "")}
      </span>
      <button
        type="button"
        onClick={() => {
          navigator.clipboard?.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
        className="h-9 rounded-lg bg-emerald px-4 text-sm font-bold text-white"
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}
