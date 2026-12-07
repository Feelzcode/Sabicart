"use client";

import { cn } from "@sabicart/ui";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { saveHomeTheme } from "./actions";

type Opt = { id: string; label: string; hint: string };

export function ThemeForm({ current, options }: { current: string; options: Opt[] }) {
  const [v, setV] = useState(current);
  const [saved, setSaved] = useState(current);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="grid gap-3">
      <fieldset className="grid gap-3">
        <legend className="sr-only">Homepage theme</legend>
        {options.map((o) => (
          <label
            key={o.id}
            className={cn(
              "flex cursor-pointer gap-3 rounded-card border border-line bg-surface p-4 transition hover:border-slate-400 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-emerald",
              v === o.id && "border-navy bg-navy-select",
            )}
          >
            <input
              type="radio"
              name="theme"
              value={o.id}
              checked={v === o.id}
              onChange={() => {
                setV(o.id);
                setMsg("");
              }}
              className="sr-only"
            />
            <span
              className={cn(
                "mt-0.5 size-5 flex-none rounded-full border-2 transition-all",
                v === o.id ? "border-[6px] border-emerald-deep" : "border-slate-300",
              )}
            />
            <span>
              <b className="block">{o.label}</b>
              <small className="text-sm text-muted">{o.hint}</small>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="flex items-center gap-3">
        <Button
          type="button"
          disabled={pending || v === saved}
          onClick={() =>
            start(async () => {
              const r = await saveHomeTheme(v);
              if (r.ok) {
                setSaved(v);
                setMsg("✓ Saved. The homepage updates right away.");
              } else setMsg("Couldn't save. Try again.");
            })
          }
        >
          {pending ? "Saving…" : "Save"}
        </Button>
        {msg ? <span className="text-sm font-semibold text-emerald-deep">{msg}</span> : null}
      </div>
    </div>
  );
}
