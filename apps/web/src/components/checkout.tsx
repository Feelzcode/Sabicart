"use client";

import { cn } from "@sabicart/ui";
import { useEffect, useMemo, useState } from "react";
import { payAction, type Quote, quoteAction } from "@/app/dashboard/billing/actions";
import type { Item } from "@/server/billing";

/** An optional line the seller can remove before paying, with alternatives (e.g. "I have one" / "Get me a new one"). */
export type CheckoutOpt = {
  key: string;
  label: string;
  choices: { id: string; label: string; note: string; item: Item | null }[];
};

const naira = (k: number) => `₦${Math.round(k / 100).toLocaleString("en-NG")}`;

/**
 * Checkout used for everything a seller buys from KobaCart. Prices always come from the server;
 * nothing unlocks until Paystack confirms the payment.
 */
export function Checkout({
  title,
  items,
  note,
  opts = [],
  recurring = false,
  after,
  onClose,
  onPaid,
}: {
  title: string;
  items: Item[];
  note?: string;
  opts?: CheckoutOpt[];
  recurring?: boolean;
  /** Where to go after paying on Paystack's page (e.g. the domain search). */
  after?: (chosen: Record<string, string | null>) => string | null;
  onClose: () => void;
  onPaid: (chosen: Record<string, string | null>) => void;
}) {
  const [on, setOn] = useState<Record<string, string | null>>(() =>
    Object.fromEntries(opts.map((o) => [o.key, o.choices[0]?.id ?? null])),
  );
  const [q, setQ] = useState<Quote | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [how, setHow] = useState<"card" | "new">("new");
  const [save, setSave] = useState(false);
  const [busy, setBusy] = useState(false);
  const all = useMemo(() => {
    const extra = opts
      .map((o) => o.choices.find((c) => c.id === on[o.key])?.item ?? null)
      .filter((x): x is Item => Boolean(x));
    return [...items, ...extra];
  }, [items, opts, on]);
  const key = JSON.stringify(all);
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-quote when the items change
  useEffect(() => {
    let live = true;
    setErr(null);
    quoteAction(all).then((r) => {
      if (!live) return;
      if (r.ok) {
        setQ(r.q);
        setHow((h) => (r.q.card ? (h === "new" && !q ? "card" : h) : "new"));
      } else setErr(r.error);
    });
    return () => {
      live = false;
    };
  }, [key]);
  const optKinds = new Set(
    opts.flatMap((o) => o.choices.map((c) => c.item?.kind).filter(Boolean) as string[]),
  );
  const pay = async () => {
    setBusy(true);
    setErr(null);
    const r = await payAction(all, {
      useCard: how === "card" && Boolean(q?.card),
      saveCard: how === "new" && save,
    });
    if (!r.ok) {
      setErr(r.error);
      setBusy(false);
      return;
    }
    if (r.status === "paid") {
      onPaid(on);
      return;
    }
    if (r.url) {
      try {
        const next = after?.(on);
        if (next) sessionStorage.setItem("kc_after", next);
      } catch {}
      window.location.href = r.url;
      return;
    }
    setErr(
      r.error ??
        (r.status === "pending"
          ? "Waiting for Paystack to confirm. Check back in a minute."
          : "The payment didn't go through."),
    );
    setBusy(false);
  };
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: backdrop closes the dialog; keyboard users have Escape and the close button
    <div
      role="presentation"
      className="fixed inset-0 z-[60] grid place-items-center bg-black/45 p-4"
      onClick={(e) => e.target === e.currentTarget && !busy && onClose()}
      onKeyDown={(e) => e.key === "Escape" && !busy && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[92vh] w-full max-w-md overflow-auto rounded-card bg-surface p-5 shadow-2xl"
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold tracking-tight">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
            className="text-xl text-muted"
          >
            ✕
          </button>
        </div>
        {!q && !err ? <p className="py-8 text-center text-muted">Working out the price…</p> : null}
        {q ? (
          <>
            <div className="divide-y divide-line rounded-xl border border-line px-4">
              {q.lines
                .filter((l) => !optKinds.has(l.kind))
                .map((l, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: lines are a fixed list for this render
                  <div key={`${l.label}${i}`} className="flex justify-between gap-3 py-3 text-[15px]">
                    <span>{l.label}</span>
                    <b>{naira(l.amount)}</b>
                  </div>
                ))}
              {opts.map((o) => {
                const c = o.choices.find((x) => x.id === on[o.key]);
                const amt = c?.item
                  ? q.lines.filter((l) => l.kind === c.item?.kind).reduce((a, l) => a + l.amount, 0)
                  : 0;
                return (
                  <div key={o.key} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 py-3">
                    <span className={cn("font-bold", !c && "text-muted")}>
                      {o.label}{" "}
                      <em className="ml-1 rounded-md bg-sub px-1.5 py-0.5 text-[11px] font-bold text-muted not-italic">
                        Optional
                      </em>
                    </span>
                    <span className="text-right">
                      <b className={cn(!c && "text-muted")}>{!c ? "—" : c.item ? naira(amt) : "Later"}</b>
                      <button
                        type="button"
                        onClick={() =>
                          setOn((s) => ({ ...s, [o.key]: c ? null : (o.choices[0]?.id ?? null) }))
                        }
                        className="block w-full text-right text-[13px] font-bold underline underline-offset-2"
                      >
                        {c ? "Remove" : "Add"}
                      </button>
                    </span>
                    {c ? <small className="col-span-2 text-[12.5px] text-muted">{c.note}</small> : null}
                    {c && o.choices.length > 1 ? (
                      <span className="col-span-2 mt-1 flex gap-1.5">
                        {o.choices.map((x) => (
                          <button
                            key={x.id}
                            type="button"
                            aria-pressed={x.id === c.id}
                            onClick={() => setOn((s) => ({ ...s, [o.key]: x.id }))}
                            className="flex-1 rounded-lg border border-line px-2 py-1.5 text-[12.5px] font-semibold text-muted aria-pressed:border-ink aria-pressed:bg-navy-select aria-pressed:text-ink"
                          >
                            {x.label}
                          </button>
                        ))}
                      </span>
                    ) : null}
                  </div>
                );
              })}
              {q.credit ? (
                <div className="flex justify-between gap-3 py-3 text-[15px] text-emerald-deep">
                  <span>{q.creditNote}</span>
                  <b>−{naira(q.credit)}</b>
                </div>
              ) : null}
              <div className="flex justify-between gap-3 py-3 text-base">
                <span>{recurring ? "Pay today" : "Total"}</span>
                <b className="text-lg">{naira(q.total)}</b>
              </div>
            </div>
            {note ? <p className="mt-3 text-[13px] leading-relaxed text-muted">{note}</p> : null}
            {q.total > 0 ? (
              <div role="radiogroup" aria-label="How to pay" className="mt-3 grid gap-2">
                {q.card ? (
                  <PayOpt on={how === "card"} onClick={() => setHow("card")} t="Saved card">
                    {q.card.brand} •••• {q.card.last4}
                    {q.card.exp ? ` · expires ${q.card.exp}` : ""}
                  </PayOpt>
                ) : null}
                <PayOpt on={how === "new"} onClick={() => setHow("new")} t="Pay with Paystack">
                  Card, bank transfer or USSD
                </PayOpt>
                {how === "new" ? (
                  <label className="mt-1 flex cursor-pointer items-start gap-2.5 text-[13.5px] leading-snug text-muted">
                    <input
                      type="checkbox"
                      checked={save}
                      onChange={(e) => setSave(e.target.checked)}
                      className="mt-0.5 size-4 flex-none accent-[#0A1628]"
                    />
                    <span>
                      Save this card for faster payments
                      {recurring ? " and to renew this plan automatically" : ""}. You can remove it any time.
                    </span>
                  </label>
                ) : null}
              </div>
            ) : null}
          </>
        ) : null}
        {err ? (
          <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">{err}</p>
        ) : null}
        <button
          type="button"
          disabled={!q || busy || Boolean(err && !q)}
          onClick={pay}
          className="mt-4 h-12 w-full rounded-button bg-emerald font-bold text-white disabled:opacity-60"
        >
          {busy
            ? how === "card"
              ? "Charging your card…"
              : "Opening Paystack…"
            : q
              ? q.total
                ? `Pay ${naira(q.total)}`
                : "Confirm"
              : "Pay"}
        </button>
        <p className="mt-2 text-center text-[12.5px] text-muted">
          {q && !q.total
            ? "Fully covered by your plan credit."
            : "Unlocks only after Paystack confirms your payment."}
        </p>
      </div>
    </div>
  );
}

function PayOpt({
  on,
  onClick,
  t,
  children,
}: {
  on: boolean;
  onClick: () => void;
  t: string;
  children: React.ReactNode;
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: styled custom control with the right ARIA role
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 rounded-xl border p-3 text-left",
        on ? "border-ink bg-navy-select" : "border-line bg-surface",
      )}
    >
      <i
        className={cn(
          "size-[18px] flex-none rounded-full border-2",
          on ? "border-[5px] border-ink" : "border-slate-300",
        )}
      />
      <span>
        <b className="block text-[14.5px]">{t}</b>
        <small className="text-[13px] text-muted">{children}</small>
      </span>
    </button>
  );
}
