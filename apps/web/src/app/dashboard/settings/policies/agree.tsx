"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { btn } from "@/components/ui";
import { agree } from "./actions";

export function AgreeButton({ updated }: { updated: boolean }) {
  const router = useRouter();
  const [ok, setOk] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className="grid gap-3 rounded-card border border-line bg-surface p-4">
      {updated ? (
        <p className="text-sm font-semibold text-amber-900">
          The policies have changed since you last agreed.
        </p>
      ) : null}
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> I agree to the
        KobaCart seller policies
      </label>
      <button
        type="button"
        className={`${btn.primary} justify-self-start`}
        disabled={!ok || pending}
        onClick={() =>
          start(async () => {
            await agree();
            router.refresh();
          })
        }
      >
        Save agreement
      </button>
    </div>
  );
}
