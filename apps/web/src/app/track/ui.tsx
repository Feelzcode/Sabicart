"use client";

import { cn } from "@sabicart/ui";
import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import { PhotoPicker } from "@/components/photo-picker";
import { btn, Input } from "@/components/ui";
import { buyerPhotoUpload, confirmReceived, findOrder, reportProblem, unlockOrder } from "./actions";

export function UnlockForm({ id }: { id: string }) {
  const [s, act, pending] = useActionState(unlockOrder, undefined);
  return (
    <form action={act} className="mt-4 grid gap-3">
      <input type="hidden" name="id" value={id} />
      <Input
        name="last4"
        inputMode="numeric"
        maxLength={4}
        placeholder="Last 4 digits"
        autoComplete="off"
        aria-label="Last 4 digits of your phone number"
        className="text-center text-lg tracking-[.3em]"
      />
      {s?.error ? <p className="text-sm font-semibold text-red-700">{s.error}</p> : null}
      <button type="submit" className={cn(btn.primary, "w-full")} disabled={pending}>
        {pending ? "Checking…" : "View tracking"}
      </button>
    </form>
  );
}

export function FindForm() {
  const [s, act, pending] = useActionState(findOrder, undefined);
  return (
    <form action={act} className="mt-4 grid gap-3">
      <Input
        name="ref"
        placeholder="Order number, e.g. KF-1001"
        autoCapitalize="characters"
        aria-label="Order number"
      />
      <Input
        name="last4"
        inputMode="numeric"
        maxLength={4}
        placeholder="Last 4 digits of your phone"
        aria-label="Last 4 digits of your phone number"
      />
      {s?.error ? <p className="text-sm font-semibold text-red-700">{s.error}</p> : null}
      <button type="submit" className={cn(btn.primary, "w-full")} disabled={pending}>
        {pending ? "Finding…" : "Track my order"}
      </button>
    </form>
  );
}

export function CopyBtn({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="ml-2 rounded-full border border-line px-2.5 py-0.5 text-xs font-bold"
      onClick={() =>
        navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        })
      }
    >
      {done ? "Copied" : label}
    </button>
  );
}

const REASONS = ["Not received", "Damaged", "Wrong item, size or colour", "Missing items", "Other"];

export function BuyerActions({
  id,
  k,
  status,
  pickup,
  store,
  report,
  review,
  canReport: reportOpen,
}: {
  id: string;
  k: string;
  status: string;
  pickup: boolean;
  store: string;
  /** The buyer already reported this order. */
  report: boolean;
  /** "new" = can leave a review, "done" = already reviewed, null = not yet. */
  review: "new" | "done" | null;
  canReport: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [sheet, setSheet] = useState<null | "got" | "report" | "sent">(null);
  const [reason, setReason] = useState<string | null>(null);
  const [details, setDetails] = useState("");
  const [err, setErr] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const canReport = !report && reportOpen;
  return (
    <>
      <div className="grid gap-2 sm:grid-cols-2">
        {status === "SHIPPED" ? (
          <button type="button" className={cn(btn.primary, "w-full")} onClick={() => setSheet("got")}>
            {pickup ? "I've picked it up" : "I got my order"}
          </button>
        ) : null}
        {review === "new" ? (
          <a className={cn(btn.primary, "w-full")} href={`/review/${id}?k=${k}`}>
            Leave a review
          </a>
        ) : null}
        {report ? (
          <a className={cn(btn.ghost, "w-full")} href={`/report/${id}?k=${k}`}>
            View your report
          </a>
        ) : canReport ? (
          <button type="button" className={cn(btn.ghost, "w-full")} onClick={() => setSheet("report")}>
            Report a problem
          </button>
        ) : null}
      </div>
      {sheet ? (
        <div
          className="fixed inset-0 z-50 grid items-end sm:place-items-center"
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            aria-label="Close"
            className="absolute inset-0 bg-slate-950/50"
            onClick={() => setSheet(null)}
          />
          <div className="relative w-full rounded-t-[20px] bg-surface p-5 pb-[calc(20px+env(safe-area-inset-bottom))] sm:max-w-md sm:rounded-[20px]">
            {sheet === "got" ? (
              <>
                <h2 className="text-xl font-extrabold">
                  {pickup ? "Picked up your order?" : "Got your order?"}
                </h2>
                <p className="mt-1 mb-4 text-sm text-muted">
                  Only confirm if everything arrived in good condition.
                </p>
                <button
                  type="button"
                  className={cn(btn.primary, "w-full")}
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      const r = await confirmReceived(id, k);
                      if (!r.ok) return setErr(r.error ?? "Try again");
                      setSheet(null);
                      router.refresh();
                    })
                  }
                >
                  {pending ? "Saving…" : "Yes, everything is fine"}
                </button>
                <button type="button" className={cn(btn.ghost, "mt-2 w-full")} onClick={() => setSheet(null)}>
                  Not yet
                </button>
              </>
            ) : sheet === "report" ? (
              <>
                <h2 className="text-xl font-extrabold">Report a problem</h2>
                <p className="mt-1 mb-3 text-sm text-muted">
                  {store} gets the chance to fix it first. If you can’t agree, you can ask KobaCart to step
                  in.
                </p>
                <b className="text-sm">What went wrong?</b>
                <div className="mt-2 flex flex-wrap gap-2">
                  {REASONS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      aria-pressed={reason === r}
                      onClick={() => setReason(r)}
                      className="rounded-full border border-line px-3 py-1.5 text-sm font-semibold aria-pressed:border-navy aria-pressed:bg-navy-select"
                    >
                      {r}
                    </button>
                  ))}
                </div>
                <label htmlFor="trd" className="mt-4 block text-sm font-bold">
                  Details <span className="font-normal text-muted">optional</span>
                </label>
                <textarea
                  id="trd"
                  rows={3}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-line p-3 text-[15px]"
                  placeholder="Tell us what happened"
                />
                <b className="mt-3 block text-sm">
                  Photos <span className="font-normal text-muted">optional, up to 3</span>
                </b>
                <div className="mt-1">
                  <PhotoPicker
                    value={photos}
                    onChange={setPhotos}
                    getTicket={() => buyerPhotoUpload(id, k)}
                  />
                </div>
                {err ? <p className="mt-2 text-sm font-semibold text-red-700">{err}</p> : null}
                <button
                  type="button"
                  className={cn(btn.primary, "mt-3 w-full")}
                  disabled={!reason || pending}
                  onClick={() =>
                    start(async () => {
                      const r = await reportProblem(id, k, reason ?? "", details, photos);
                      if (!r.ok) return setErr(r.error ?? "Try again");
                      if (r.url) {
                        location.href = r.url;
                        return;
                      }
                      setSheet("sent");
                    })
                  }
                >
                  {pending ? "Sending…" : "Send report"}
                </button>
              </>
            ) : (
              <div className="text-center">
                <span className="mx-auto mb-3 grid size-14 place-items-center rounded-full bg-emerald-100 text-2xl text-emerald-700">
                  ✓
                </span>
                <h2 className="text-xl font-extrabold">Report sent</h2>
                <p className="mt-1 mb-4 text-sm text-muted">
                  {store} will contact you to sort it out. KobaCart has a copy too.
                </p>
                <button type="button" className={cn(btn.primary, "w-full")} onClick={() => setSheet(null)}>
                  Done
                </button>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
