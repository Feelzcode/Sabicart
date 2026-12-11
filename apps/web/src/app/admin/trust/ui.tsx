"use client";

import { cn } from "@sabicart/ui";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { btn } from "@/components/ui";
import type { TrustRules } from "@/server/trust";
import { adminMessage, decideCase, finishData, moderateReview, saveRules, setTrusted } from "./actions";

type R = { ok: boolean; error?: string };
const field = "mt-1 w-full rounded-xl border border-line p-2.5 text-[15px] font-normal";

function useAct() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const go = (fn: () => Promise<R>, msg = "Saved", after?: () => void) =>
    start(async () => {
      setErr("");
      setOk("");
      const r = await fn();
      if (!r.ok) return setErr(r.error ?? "Something went wrong");
      setOk(msg);
      after?.();
      router.refresh();
    });
  const note = err ? (
    <p className="text-sm font-semibold text-red-700" role="alert">
      {err}
    </p>
  ) : ok ? (
    <p className="text-sm font-semibold text-emerald-700">{ok}</p>
  ) : null;
  return { pending, go, note };
}

export function DecisionPanel({
  orderId,
  total,
  online,
}: {
  orderId: string;
  total: string;
  online: boolean;
}) {
  const { pending, go, note } = useAct();
  const [refund, setRefund] = useState<boolean | null>(null);
  const [partial, setPartial] = useState("");
  const [fault, setFault] = useState(true);
  const [msg, setMsg] = useState("");
  const [reason, setReason] = useState("");
  const [chat, setChat] = useState("");
  return (
    <section className="grid gap-3 rounded-card border border-line bg-surface p-5">
      <h2 className="text-lg font-extrabold">KobaCart’s decision</h2>
      <div className="grid gap-2 sm:grid-cols-2">
        {[
          [true, "Refund the buyer"],
          [false, "Side with the seller"],
        ].map(([v, l]) => (
          <button
            key={String(v)}
            type="button"
            aria-pressed={refund === v}
            onClick={() => setRefund(v as boolean)}
            className={cn(
              "rounded-xl border p-3 text-left text-sm font-semibold",
              refund === v ? "border-navy bg-navy-select" : "border-line",
            )}
          >
            {l as string}
          </button>
        ))}
      </div>
      {refund === true ? (
        <>
          <label className="block text-sm font-bold">
            Amount <span className="font-normal text-muted">leave empty for the full {total}</span>
            <input
              inputMode="decimal"
              value={partial}
              onChange={(e) => setPartial(e.target.value.replace(/[^\d.]/g, ""))}
              className={field}
            />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={fault} onChange={(e) => setFault(e.target.checked)} />
            The seller was at fault (counts against Trusted seller)
          </label>
          <p className="rounded-lg bg-amber-50 p-2 text-[13px] text-amber-900">
            {online
              ? "Paystack refunds the buyer from the store’s payment account."
              : "Paid by direct transfer: the seller must send the refund. The buyer confirms when it arrives."}
          </p>
        </>
      ) : null}
      {refund === false ? (
        <label className="block text-sm font-bold">
          Reason (kept in the audit log)
          <textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className={field} />
        </label>
      ) : null}
      {refund !== null ? (
        <>
          <label className="block text-sm font-bold">
            Message to both sides
            <textarea rows={3} value={msg} onChange={(e) => setMsg(e.target.value)} className={field} />
          </label>
          <button
            type="button"
            className={cn(btn.primary, "w-full")}
            disabled={pending}
            onClick={() =>
              go(
                () =>
                  decideCase(orderId, {
                    refund,
                    amount: partial ? Number(partial) : undefined,
                    sellerFault: refund ? fault : false,
                    message: msg,
                    reason,
                  }),
                "Decision sent",
              )
            }
          >
            {pending ? "Saving…" : "Send decision"}
          </button>
        </>
      ) : null}
      <hr className="border-line" />
      <label className="block text-sm font-bold">
        Message both sides without deciding
        <textarea rows={2} value={chat} onChange={(e) => setChat(e.target.value)} className={field} />
      </label>
      <button
        type="button"
        className={cn(btn.ghost, "justify-self-start")}
        disabled={pending || !chat.trim()}
        onClick={() =>
          go(
            () => adminMessage(orderId, chat),
            "Message sent",
            () => setChat(""),
          )
        }
      >
        Send message
      </button>
      {note}
    </section>
  );
}

export function RulesForm({ rules }: { rules: TrustRules }) {
  const { pending, go, note } = useAct();
  const [r, setR] = useState(rules);
  const [why, setWhy] = useState("");
  const t = r.trusted;
  const num = (label: string, value: number, set: (n: number) => void, step = 1) => (
    <label className="block text-sm font-bold">
      {label}
      <input
        type="number"
        step={step}
        value={value}
        onChange={(e) => set(Number(e.target.value))}
        className={field}
      />
    </label>
  );
  const setT = (k: keyof TrustRules["trusted"], v: number | boolean) =>
    setR({ ...r, trusted: { ...t, [k]: v } });
  return (
    <section className="grid gap-4 rounded-card border border-line bg-surface p-5">
      <div>
        <h2 className="text-lg font-extrabold">Buyer reports</h2>
        <div className="mt-2 grid gap-3 sm:grid-cols-3">
          {num("Days to report after delivery", r.reportDays, (n) => setR({ ...r, reportDays: n }))}
          <label className="flex items-center gap-2 self-end pb-3 text-sm font-bold">
            <input
              type="checkbox"
              checked={r.flagOn}
              onChange={(e) => setR({ ...r, flagOn: e.target.checked })}
            />
            Flag stores with many open cases
          </label>
          {num("Open cases before a flag", r.flagCases, (n) => setR({ ...r, flagCases: n }))}
        </div>
      </div>
      <div>
        <h2 className="text-lg font-extrabold">Trusted seller</h2>
        <label className="mt-2 flex items-center gap-2 text-sm font-bold">
          <input type="checkbox" checked={t.auto} onChange={(e) => setT("auto", e.target.checked)} />
          Give the badge automatically when every check is met
        </label>
        <div className="mt-2 grid gap-3 sm:grid-cols-4">
          {num("Completed orders", t.orders, (n) => setT("orders", n))}
          {num("Verified reviews", t.reviews, (n) => setT("reviews", n))}
          {num("Average rating", t.rating, (n) => setT("rating", n), 0.1)}
          {num("Seller-fault complaints below %", t.rate, (n) => setT("rate", n), 0.5)}
          {num("Count complaints from … orders", t.sample, (n) => setT("sample", n))}
          {num("Window (days)", t.days, (n) => setT("days", n))}
          {num("Cases waiting on KobaCart (max)", t.unresolved, (n) => setT("unresolved", n))}
        </div>
      </div>
      <div className="grid gap-2 rounded-xl bg-sub p-3 text-sm text-muted">
        <b className="text-ink">Not available yet</b>
        <label className="flex items-center gap-2 opacity-60">
          <input type="checkbox" disabled /> Take refunds from the seller’s future payouts
        </label>
        <label className="flex items-center gap-2 opacity-60">
          <input type="checkbox" disabled /> Hold payouts on large orders from new stores
        </label>
        <small>Needs Paystack settlement controls.</small>
      </div>
      <label className="block text-sm font-bold">
        Reason for the change (kept in the audit log)
        <input value={why} onChange={(e) => setWhy(e.target.value)} className={field} />
      </label>
      <button
        type="button"
        className={cn(btn.primary, "justify-self-start")}
        disabled={pending}
        onClick={() => go(() => saveRules(r, why), "Rules saved")}
      >
        {pending ? "Saving…" : "Save rules"}
      </button>
      {note}
    </section>
  );
}

export function TrustedForm() {
  const { pending, go, note } = useAct();
  const [slug, setSlug] = useState("");
  const [v, setV] = useState<"auto" | "on" | "off">("auto");
  const [why, setWhy] = useState("");
  return (
    <section className="mb-4 grid gap-3 rounded-card border border-line bg-surface p-5">
      <h2 className="text-lg font-extrabold">Override a store’s badge</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block text-sm font-bold">
          Store link name
          <input
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className={field}
            placeholder="e.g. t-food"
          />
        </label>
        <label className="block text-sm font-bold">
          Badge
          <select value={v} onChange={(e) => setV(e.target.value as typeof v)} className={field}>
            <option value="auto">Automatic</option>
            <option value="on">Always Trusted</option>
            <option value="off">Never Trusted</option>
          </select>
        </label>
        <label className="block text-sm font-bold">
          Reason
          <input value={why} onChange={(e) => setWhy(e.target.value)} className={field} />
        </label>
      </div>
      <button
        type="button"
        className={cn(btn.primary, "justify-self-start")}
        disabled={pending}
        onClick={() => go(() => setTrusted(slug, v, why), "Saved")}
      >
        Save
      </button>
      {note}
    </section>
  );
}

export function ModRow({
  r,
}: {
  r: {
    id: string;
    store: string;
    who: string;
    stars: number;
    text: string;
    status: string;
    flag: string;
    hiddenReason: string;
  };
}) {
  const { pending, go, note } = useAct();
  const [why, setWhy] = useState("");
  return (
    <li className="grid gap-2 rounded-xl border border-line p-3">
      <span className="text-sm">
        <b className="text-amber-500">{"★".repeat(r.stars)}</b> <b>{r.who}</b> on <b>{r.store}</b>
        {r.status !== "VISIBLE" ? <span className="text-muted"> · {r.status.toLowerCase()}</span> : null}
      </span>
      {r.text ? <p className="text-[15px]">{r.text}</p> : <p className="text-sm text-muted">No text.</p>}
      {r.flag ? <small className="text-amber-800">{r.flag}</small> : null}
      {r.hiddenReason ? <small className="text-muted">Hidden: {r.hiddenReason}</small> : null}
      <input
        value={why}
        onChange={(e) => setWhy(e.target.value)}
        className={field}
        placeholder="Reason (needed to hide)"
        aria-label="Reason"
      />
      <div className="flex flex-wrap gap-2">
        {r.status === "HIDDEN" ? (
          <button
            type="button"
            className={btn.ghost}
            disabled={pending}
            onClick={() => go(() => moderateReview(r.id, "SHOW", why), "Shown again")}
          >
            Show again
          </button>
        ) : (
          <>
            <button
              type="button"
              className={btn.ghost}
              disabled={pending}
              onClick={() => go(() => moderateReview(r.id, "KEEP", why), "Kept")}
            >
              Keep it up
            </button>
            <button
              type="button"
              className={btn.ghost}
              disabled={pending}
              onClick={() => go(() => moderateReview(r.id, "HIDE", why), "Hidden")}
            >
              Hide
            </button>
          </>
        )}
      </div>
      {note}
    </li>
  );
}

export function DataRow({
  r,
}: {
  r: {
    id: string;
    ref: string;
    email: string;
    role: string;
    type: string;
    kind: string;
    reason: string;
    date: string;
    done: boolean;
    note: string;
  };
}) {
  const { pending, go, note } = useAct();
  const [msg, setMsg] = useState("");
  return (
    <li className="grid gap-2 rounded-xl border border-line p-3">
      <span className="text-sm">
        <b>{r.ref}</b> · {r.type} · {r.role.toLowerCase()} · {r.email}
        <small className="block text-muted">
          Confirmed {r.date}
          {r.reason ? ` · ${r.reason}` : ""}
        </small>
      </span>
      {r.done ? (
        <small className="text-muted">Done{r.note ? `: ${r.note}` : ""}</small>
      ) : (
        <>
          {r.kind === "EXPORT" ? (
            <a className="text-sm font-semibold text-emerald-deep" href={`/admin/trust/data/${r.id}`}>
              Download their data (JSON) to send them
            </a>
          ) : null}
          <input
            value={msg}
            onChange={(e) => setMsg(e.target.value)}
            className={field}
            placeholder="Note to the requester (emailed)"
            aria-label="Note"
          />
          <button
            type="button"
            className={cn(btn.primary, "justify-self-start")}
            disabled={pending}
            onClick={() => go(() => finishData(r.id, msg), "Done")}
          >
            {r.kind === "DELETE" ? "Delete and mark done" : "Mark done"}
          </button>
        </>
      )}
      {note}
    </li>
  );
}
