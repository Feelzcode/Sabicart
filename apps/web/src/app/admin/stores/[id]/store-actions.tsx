"use client";

import { useState, useTransition } from "react";
import { btn } from "@/components/ui";
import { storeAction } from "../../actions";

export function StoreActions({ id, held, suspended }: { id: string; held: boolean; suspended: boolean }) {
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const run = (a: "hold" | "release" | "suspend" | "restore") =>
    start(async () => {
      setErr("");
      const r = await storeAction(id, a, note);
      if (!r.ok) setErr(r.error ?? "Something went wrong");
      else setNote("");
    });
  return (
    <div className="grid gap-3">
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={2}
        placeholder="Note for the history (required to hold or suspend)"
        className="w-full rounded-button border-[1.5px] border-line bg-surface px-3 py-2 text-sm outline-none focus:border-emerald"
      />
      {err ? <p className="text-sm font-semibold text-red-700">{err}</p> : null}
      <div className="grid gap-2 sm:grid-cols-2">
        {held && !suspended ? (
          <button type="button" disabled={pending} onClick={() => run("release")} className={btn.primary}>
            Release payouts
          </button>
        ) : (
          <button
            type="button"
            disabled={pending || suspended}
            onClick={() => run("hold")}
            className={btn.ghost}
          >
            Hold payouts
          </button>
        )}
        {suspended ? (
          <button type="button" disabled={pending} onClick={() => run("restore")} className={btn.ghost}>
            Restore store
          </button>
        ) : (
          <button
            type="button"
            disabled={pending}
            onClick={() => run("suspend")}
            className={`${btn.ghost} border-red-200 bg-red-50 text-red-700`}
          >
            Suspend store
          </button>
        )}
      </div>
      <p className="text-[13px] text-muted">
        Suspending hides the store from buyers and holds payouts. Every action is saved with your email and
        the time.
      </p>
    </div>
  );
}
