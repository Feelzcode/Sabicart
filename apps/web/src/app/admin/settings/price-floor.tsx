"use client";

import { useState, useTransition } from "react";
import { savePriceFloors } from "./actions";

export function PriceFloorForm({ rows }: { rows: { currency: string; symbol: string; major: number }[] }) {
  const [vals, setVals] = useState<Record<string, string>>(
    Object.fromEntries(rows.map((r) => [r.currency, String(r.major)])),
  );
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        setMsg("");
        start(async () => {
          const r = await savePriceFloors(
            Object.fromEntries(rows.map((x) => [x.currency, Number(vals[x.currency])])),
          );
          setMsg(r.ok ? "Saved." : (r.error ?? "Couldn't save."));
        });
      }}
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {rows.map((r) => (
          <label key={r.currency} className="grid gap-1 text-sm font-semibold">
            {r.currency}
            <span className="flex items-center gap-1 rounded-xl border border-line px-3">
              <span className="text-muted">{r.symbol}</span>
              <input
                inputMode="decimal"
                className="h-10 w-full bg-transparent outline-none"
                value={vals[r.currency]}
                onChange={(e) => setVals({ ...vals, [r.currency]: e.target.value.replace(/[^\d.]/g, "") })}
                aria-label={`Lowest price in ${r.currency}`}
              />
            </span>
          </label>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="h-10 rounded-xl bg-emerald px-4 text-sm font-bold text-white disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save lowest prices"}
        </button>
        <span className="text-sm text-muted" role="status">
          {msg}
        </span>
      </div>
    </form>
  );
}
