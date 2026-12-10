"use client";

import { type FeatureState, PAID_FEATURES, type PaidFeature } from "@sabicart/core";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { endGiven, givePlan, savePrices, setDomainStatus, setFeature } from "./actions";

type Prices = Parameters<typeof savePrices>[0];
const inp =
  "h-10 w-full rounded-lg border border-line bg-surface px-2.5 font-bold outline-none focus:border-ink";

function Money({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <label className="grid gap-1 text-[13px] font-semibold text-muted">
      {label}
      <span className="flex items-center rounded-lg border border-line bg-surface pl-2.5 focus-within:border-ink">
        <span className="font-bold text-muted">₦</span>
        <input
          inputMode="numeric"
          value={value ? value.toLocaleString("en-NG") : ""}
          onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "")) || 0)}
          className="h-10 w-full bg-transparent px-1.5 font-bold text-ink outline-none"
          aria-label={label}
        />
      </span>
    </label>
  );
}

export function PriceForm({ init }: { init: Prices }) {
  const [p, setP] = useState(init);
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const [pending, start] = useTransition();
  const grid = "grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3";
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await savePrices(p);
          setMsg(r.ok ? { t: "Prices saved", ok: true } : { t: r.error ?? "Couldn't save", ok: false });
        });
      }}
    >
      <h3 className="mb-2 text-sm font-bold">Plans</h3>
      <div className={grid}>
        <Money
          label="Growth · monthly"
          value={p.plans.GROWTH.MONTHLY}
          onChange={(n) => setP({ ...p, plans: { ...p.plans, GROWTH: { ...p.plans.GROWTH, MONTHLY: n } } })}
        />
        <Money
          label="Growth · yearly"
          value={p.plans.GROWTH.YEARLY}
          onChange={(n) => setP({ ...p, plans: { ...p.plans, GROWTH: { ...p.plans.GROWTH, YEARLY: n } } })}
        />
        <Money
          label="Pro Brand · monthly"
          value={p.plans.PRO.MONTHLY}
          onChange={(n) => setP({ ...p, plans: { ...p.plans, PRO: { ...p.plans.PRO, MONTHLY: n } } })}
        />
        <Money
          label="Pro Brand · yearly"
          value={p.plans.PRO.YEARLY}
          onChange={(n) => setP({ ...p, plans: { ...p.plans, PRO: { ...p.plans.PRO, YEARLY: n } } })}
        />
      </div>
      <h3 className="mt-5 mb-2 text-sm font-bold">Extras</h3>
      <div className={grid}>
        <Money
          label="+20 product slots · once per store"
          value={p.slots}
          onChange={(n) => setP({ ...p, slots: n })}
        />
        <Money label="Growth template" value={p.tplGrowth} onChange={(n) => setP({ ...p, tplGrowth: n })} />
        <Money label="Pro Luxury template" value={p.tplPro} onChange={(n) => setP({ ...p, tplPro: n })} />
        <Money label="Badge removal · per year" value={p.badge} onChange={(n) => setP({ ...p, badge: n })} />
        <Money
          label="Connect own domain · setup fee"
          value={p.domainConnect}
          onChange={(n) => setP({ ...p, domainConnect: n })}
        />
        <Money
          label="New domain · setup fee (+ domain price)"
          value={p.domainNew}
          onChange={(n) => setP({ ...p, domainNew: n })}
        />
      </div>
      <h3 className="mt-5 mb-1 text-sm font-bold">Domain prices</h3>
      <p className="mb-2 text-[13px] text-muted">
        What the registrar charges for 1 year. Sellers pay this plus the new-domain setup fee.
      </p>
      <div className={grid}>
        {p.tlds.map(([t, v], i) => (
          <Money
            key={t}
            label={`${t} · 1 year`}
            value={v}
            onChange={(n) => setP({ ...p, tlds: p.tlds.map((x, j) => (j === i ? [x[0], n] : x)) })}
          />
        ))}
      </div>
      <h3 className="mt-5 mb-2 text-sm font-bold">WhatsApp bundles</h3>
      <div className={grid}>
        {p.wa.map(([n, v], i) => (
          <Money
            key={n}
            label={`${n} messages`}
            value={v}
            onChange={(x) => setP({ ...p, wa: p.wa.map((w, j) => (j === i ? [w[0], x] : w)) })}
          />
        ))}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="h-11 rounded-button bg-emerald px-5 font-bold text-white"
        >
          {pending ? "Saving…" : "Save prices"}
        </button>
        {msg ? (
          <span
            className={
              msg.ok ? "text-sm font-semibold text-emerald-deep" : "text-sm font-semibold text-red-700"
            }
          >
            {msg.t}
          </span>
        ) : null}
      </div>
    </form>
  );
}

export function FeatureSwitch({ state }: { state: Record<PaidFeature, FeatureState> }) {
  const [s, setS] = useState(state);
  const [, start] = useTransition();
  return (
    <div className="divide-y divide-line">
      {PAID_FEATURES.map(([k, label]) => (
        <div key={k} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
          <b className="text-[14.5px]">{label}</b>
          <fieldset className="flex gap-1 rounded-lg border border-line bg-sub p-0.5">
            <legend className="sr-only">{label}</legend>
            {(["live", "soon", "off"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={s[k] === v}
                onClick={() => {
                  setS({ ...s, [k]: v });
                  start(async () => {
                    await setFeature(k, v);
                  });
                }}
                className="rounded-md px-2.5 py-1 text-xs font-semibold text-muted aria-pressed:bg-navy-select aria-pressed:text-ink aria-pressed:shadow-[inset_0_0_0_1px_#0A1628]"
              >
                {v === "live" ? "Live" : v === "soon" ? "Coming soon" : "Off"}
              </button>
            ))}
          </fieldset>
        </div>
      ))}
    </div>
  );
}

export function GiveForm() {
  const router = useRouter();
  const d = new Date(Date.now() + 31 * 86_400_000).toISOString().slice(0, 10);
  const [f, setF] = useState({ email: "", plan: "PRO" as "GROWTH" | "PRO", until: d, note: "" });
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await givePlan(f);
          setMsg(
            r.ok
              ? { t: "Plan given. The seller sees it straight away.", ok: true }
              : { t: r.error ?? "", ok: false },
          );
          if (r.ok) router.refresh();
        });
      }}
    >
      <label className="grid gap-1 text-[13px] font-semibold text-muted">
        Seller’s email
        <input
          required
          type="email"
          value={f.email}
          onChange={(e) => setF({ ...f, email: e.target.value })}
          className={inp}
          placeholder="seller@email.com"
        />
      </label>
      <label className="grid gap-1 text-[13px] font-semibold text-muted">
        Plan
        <select
          value={f.plan}
          onChange={(e) => setF({ ...f, plan: e.target.value as "GROWTH" | "PRO" })}
          className={inp}
        >
          <option value="PRO">Pro Brand</option>
          <option value="GROWTH">Growth</option>
        </select>
      </label>
      <label className="grid gap-1 text-[13px] font-semibold text-muted">
        Until
        <input
          type="date"
          required
          value={f.until}
          onChange={(e) => setF({ ...f, until: e.target.value })}
          className={inp}
        />
      </label>
      <label className="grid gap-1 text-[13px] font-semibold text-muted">
        Note
        <input
          value={f.note}
          onChange={(e) => setF({ ...f, note: e.target.value })}
          className={inp}
          placeholder="Paid ₦15,000 by transfer"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="h-10 rounded-button bg-emerald px-4 font-bold text-white"
      >
        Give plan
      </button>
      {msg ? (
        <p className={`col-span-full text-sm font-semibold ${msg.ok ? "text-emerald-deep" : "text-red-700"}`}>
          {msg.t}
        </p>
      ) : null}
    </form>
  );
}

export function EndGrant({ userId }: { userId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (!confirm("End this plan now? The seller moves to Starter. Nothing is deleted.")) return;
        start(async () => {
          await endGiven(userId);
          router.refresh();
        });
      }}
      className="text-sm font-bold text-red-700 underline"
    >
      End now
    </button>
  );
}

export function DomainRow(p: { id: string; host: string; store: string; register: boolean; status: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (s: "VERIFIED" | "FAILED") =>
    start(async () => {
      await setDomainStatus(p.id, s);
      router.refresh();
    });
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-3">
      <span>
        <b className="block break-all">{p.host}</b>
        <small className="text-muted">
          {p.store} ·{" "}
          {p.register
            ? "Register it on Namecheap first, then add it in Vercel"
            : "Add it in Vercel (Settings → Domains)"}
          {p.status === "FAILED" ? " · marked as couldn’t connect" : ""}
        </small>
      </span>
      <span className="flex gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => go("VERIFIED")}
          className="h-9 rounded-button bg-emerald px-3 text-sm font-bold text-white"
        >
          Connected
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => go("FAILED")}
          className="h-9 rounded-button border border-line px-3 text-sm font-bold"
        >
          Couldn’t connect
        </button>
      </span>
    </div>
  );
}
