"use client";

import { useState, useTransition } from "react";
import { saveSubdomains } from "./actions";

export function SubdomainSwitch({ on: initial, example }: { on: boolean; example: string | null }) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="text-sm">
        {on ? <b className="text-emerald-deep">On.</b> : <b>Off.</b>}{" "}
        {example
          ? on
            ? `Sellers see ${example} as a second link to share.`
            : `Sellers only see the /s/ link.`
          : "Set APP_ROOT_DOMAIN to kobacart.com in Vercel first."}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label="Store subdomains"
        disabled={pending || !example}
        onClick={() => {
          const next = !on;
          if (
            next &&
            !confirm("Turn on only after *.kobacart.com shows as connected in Vercel. Turn it on now?")
          )
            return;
          setOn(next);
          start(async () => {
            await saveSubdomains(next);
          });
        }}
        className={`relative h-7 w-12 flex-none rounded-full transition-colors disabled:opacity-50 ${on ? "bg-emerald" : "bg-slate-300"}`}
      >
        <span
          className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`}
        />
      </button>
    </div>
  );
}
