"use client";

import { useState, useTransition } from "react";
import { btn } from "@/components/ui";
import { joinWaitlist } from "./waitlist-actions";

export function WaitlistButton({ feature, on }: { feature: string; on: boolean }) {
  const [done, setDone] = useState(on);
  const [pending, start] = useTransition();
  return done ? (
    <p className="mt-3.5 font-bold text-emerald-deep">
      ✓ You&apos;re on the list. We&apos;ll tell you first.
    </p>
  ) : (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(async () => setDone((await joinWaitlist(feature)).ok))}
      className={`${btn.primary} mt-3.5`}
    >
      {pending ? "Adding you…" : "Tell me when it’s ready"}
    </button>
  );
}
