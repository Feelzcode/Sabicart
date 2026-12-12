"use client";

import { cn } from "@sabicart/ui";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { btn, Field, Input, Select } from "@/components/ui";
import { lookupBank, savePayments } from "./actions";

type B = { code: string; name: string; accountNumber: string } | null;
type Init = {
  online: boolean;
  route: "SABI_PAY" | "OWN_PAYSTACK";
  payout: B;
  payoutName: string;
  publicKey: string;
  hasSecret: boolean;
  transfer: boolean;
  transferBank: B;
  transferName: string;
  same: boolean;
  first: "ONLINE" | "TRANSFER";
};

const BADGES: Record<string, string[]> = {
  NG: ["Visa", "Mastercard", "Verve", "Instant bank transfer", "USSD"],
  GH: ["Visa", "Mastercard", "Mobile money"],
  KE: ["Visa", "Mastercard", "M-Pesa"],
  ZA: ["Visa", "Mastercard", "EFT"],
};
const FEE: Record<string, string> = { STARTER: "2.5%", GROWTH: "1.5%", PRO: "0.5%" };

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: styled switch
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={cn(
        "relative h-7 w-12 flex-none rounded-full transition-colors",
        on ? "bg-emerald" : "bg-slate-300",
      )}
    >
      <span
        className={cn(
          "absolute top-1 size-5 rounded-full bg-white shadow transition-all",
          on ? "left-6" : "left-1",
        )}
      />
    </button>
  );
}

function BankFields(p: {
  id: string;
  banks: { code: string; name: string }[];
  value: B;
  name: string;
  canLookup: boolean;
  onChange: (b: B, name: string) => void;
  mustMatch?: boolean;
}) {
  const [code, setCode] = useState(
    p.value?.code || p.banks.find((b) => b.name === p.value?.name)?.code || "",
  );
  const [bankName, setBankName] = useState(p.value?.name ?? "");
  const [acct, setAcct] = useState(p.value?.accountNumber ?? "");
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(p.name ? { t: p.name, ok: true } : null);
  const { banks, canLookup, mustMatch, onChange } = p;
  const report = (c: string, n: string, a: string, account: string) => {
    const name = banks.length ? (banks.find((b) => b.code === c)?.name ?? "") : n;
    onChange(a.length === 10 && (c || name) ? { code: c, name, accountNumber: a } : null, account);
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: look up only when the bank or number changes
  useEffect(() => {
    if (!canLookup || !code || acct.length !== 10) return;
    let live = true;
    lookupBank(code, acct).then((r) => {
      if (!live) return;
      const next = !r.ok
        ? { t: r.error, ok: false }
        : mustMatch && !r.match
          ? { t: `This account is in the name ${r.accountName}. It must match your name.`, ok: false }
          : { t: r.accountName, ok: true };
      setMsg(next);
      report(code, bankName, acct, next.ok ? next.t : "");
    });
    return () => {
      live = false;
    };
  }, [code, acct]);
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Bank" htmlFor={`${p.id}b`}>
        {p.banks.length ? (
          <Select
            id={`${p.id}b`}
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setMsg(null);
              report(e.target.value, bankName, acct, "");
            }}
          >
            <option value="">Choose your bank</option>
            {p.banks.map((b) => (
              <option key={b.code} value={b.code}>
                {b.name}
              </option>
            ))}
          </Select>
        ) : (
          <Input
            id={`${p.id}b`}
            value={bankName}
            onChange={(e) => setBankName(e.target.value)}
            placeholder="e.g. GTBank"
          />
        )}
      </Field>
      <Field label="Account number" htmlFor={`${p.id}a`}>
        <Input
          id={`${p.id}a`}
          inputMode="numeric"
          maxLength={10}
          value={acct}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "");
            setAcct(v);
            setMsg(null);
            report(code, bankName, v, "");
          }}
          placeholder="10 digits"
        />
      </Field>
      {msg ? (
        <p
          className={cn(
            "rounded-lg px-3 py-2 text-sm sm:col-span-2",
            msg.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-800",
          )}
        >
          {msg.ok ? (
            <>
              ✓ Account name: <b>{msg.t}</b>
            </>
          ) : (
            msg.t
          )}
        </p>
      ) : p.canLookup ? (
        <p className="text-[13px] text-muted sm:col-span-2">
          We check the account name with the bank as you type.
        </p>
      ) : null}
    </div>
  );
}

export function PaymentsForm(p: {
  plan: string;
  country: string;
  banks: { code: string; name: string }[];
  canLookup: boolean;
  webhook: string;
  storeUrl: string;
  initial: Init;
}) {
  const router = useRouter();
  const [s, setS] = useState(p.initial);
  const [secret, setSecret] = useState("");
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const pro = p.plan === "PRO";
  const set = (patch: Partial<Init>) => setS((x) => ({ ...x, ...patch }));
  const both = s.online && s.transfer;
  const sameOk = s.online && s.route === "SABI_PAY";

  return (
    <form
      className="grid gap-3.5 rounded-2xl border border-line bg-surface p-4 lg:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          setMsg(null);
          const r = await savePayments({
            online: s.online,
            route: s.route,
            payout: s.payout,
            publicKey: s.publicKey,
            secretKey: secret,
            transfer: s.transfer,
            same: s.same && sameOk,
            transferBank: s.transferBank,
            first: s.first,
          });
          setMsg(r.ok ? { t: "Payment settings saved", ok: true } : { t: r.error, ok: false });
          if (r.ok) router.refresh();
        });
      }}
    >
      <div>
        <h3 className="text-lg font-extrabold">How buyers can pay</h3>
        <p className="mt-1.5 text-sm text-muted">
          Turn on one or both. When both are on, buyers choose at checkout.
        </p>
      </div>

      <section
        className={cn(
          "grid gap-3 rounded-[14px] border-[1.5px] bg-surface p-3.5",
          s.online ? "border-emerald/50" : "border-line",
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <b className="text-[15.5px]">Pay online with Paystack</b>{" "}
            <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
              Automatic · Recommended
            </span>
            <p className="mt-1 text-sm text-muted">
              Buyers pay on Paystack's secure page. Orders are marked paid the moment Paystack confirms. No
              receipts to check.
            </p>
          </div>
          <Toggle on={s.online} onChange={(v) => set({ online: v })} label="Pay online with Paystack" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <span className="rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-xs font-extrabold text-[#011B33]">
            Paystack
          </span>
          {(BADGES[p.country] ?? BADGES.NG ?? []).map((x) => (
            <span
              key={x}
              className="rounded-md border border-line bg-white px-2 py-0.5 text-xs font-bold text-slate-700"
            >
              {x}
            </span>
          ))}
        </div>
        {s.online ? (
          <>
            <fieldset className="grid gap-2">
              <legend className="sr-only">Which Paystack account</legend>
              {(
                [
                  [
                    "SABI_PAY",
                    "KobaCart Pay",
                    `No Paystack account needed. Payouts to your bank are automatic. Fee per sale on your plan: ${FEE[p.plan] ?? "2.5%"}. Paystack's own fee is paid by you, never added to the buyer's total.`,
                  ],
                  [
                    "OWN_PAYSTACK",
                    "My own Paystack account",
                    pro
                      ? "Money goes straight to your Paystack. No KobaCart fee per sale."
                      : "Available on Pro Brand.",
                  ],
                ] as const
              ).map(([k, t, d]) => {
                const locked = k === "OWN_PAYSTACK" && !pro;
                return (
                  <label
                    key={k}
                    className={cn(
                      "flex cursor-pointer gap-3 rounded-xl border p-3.5",
                      s.route === k ? "border-navy bg-navy-select" : "border-line",
                      locked && "cursor-not-allowed opacity-60",
                    )}
                  >
                    <input
                      type="radio"
                      name="route"
                      className="mt-1 size-4 accent-emerald-600"
                      checked={s.route === k}
                      disabled={locked}
                      onChange={() => set({ route: k })}
                    />
                    <span>
                      <b className="block text-[15px]">
                        {t}{" "}
                        {k === "OWN_PAYSTACK" ? (
                          <span className="ml-1 rounded bg-navy px-1.5 py-0.5 text-[10.5px] font-extrabold text-white">
                            Pro
                          </span>
                        ) : null}
                      </b>
                      <small className="text-[13.5px] text-muted">{d}</small>
                    </span>
                  </label>
                );
              })}
            </fieldset>
            {s.route === "SABI_PAY" ? (
              <div className="grid gap-2 rounded-xl border border-line p-4">
                <b className="text-sm">Where should we send your money?</b>
                <BankFields
                  id="po"
                  banks={p.banks}
                  value={s.payout}
                  name={s.payoutName}
                  canLookup={p.canLookup}
                  mustMatch
                  onChange={(b, n) => set({ payout: b, payoutName: n })}
                />
              </div>
            ) : (
              <div className="grid gap-3 rounded-xl border border-line p-4">
                <Field label="Paystack public key" htmlFor="pk">
                  <Input
                    id="pk"
                    value={s.publicKey}
                    onChange={(e) => set({ publicKey: e.target.value })}
                    placeholder="pk_live_…"
                  />
                </Field>
                <Field
                  label="Paystack secret key"
                  hint={
                    s.hasSecret
                      ? "Saved and encrypted. Leave blank to keep it."
                      : "Stored encrypted. Never shown on your store."
                  }
                  htmlFor="sk"
                >
                  <Input
                    id="sk"
                    type="password"
                    autoComplete="off"
                    value={secret}
                    onChange={(e) => setSecret(e.target.value)}
                    placeholder={s.hasSecret ? "••••••••" : "sk_live_…"}
                  />
                </Field>
                <div className="text-sm">
                  <b>Webhook link</b>{" "}
                  <span className="text-muted">(paste in Paystack → Settings → API Keys &amp; Webhooks)</span>
                  <div className="mt-1 flex items-center gap-2 rounded-lg bg-sub px-3 py-2 font-mono text-xs">
                    <span className="min-w-0 flex-1 truncate">{p.webhook}</span>
                    <button
                      type="button"
                      className="font-sans text-xs font-bold text-emerald-deep"
                      onClick={() => navigator.clipboard?.writeText(p.webhook)}
                    >
                      Copy
                    </button>
                  </div>
                </div>
                <p className="text-[13px] text-muted">
                  KobaCart confirms each payment through this link, but the money goes straight to you.
                  Refunds come from your Paystack balance, so KobaCart payment protection doesn’t cover them.
                </p>
              </div>
            )}
          </>
        ) : null}
      </section>

      <section
        className={cn(
          "grid gap-3 rounded-[14px] border-[1.5px] bg-surface p-3.5",
          s.transfer ? "border-emerald/50" : "border-line",
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <b className="text-[15.5px]">Direct bank transfer</b>{" "}
            <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">
              You confirm each payment
            </span>
            <p className="mt-1 text-sm text-muted">
              Buyers transfer to your own account and can attach a receipt. You check your bank app, then tap
              Confirm in Orders. No KobaCart fee.
            </p>
            <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-900">
              Buyers see that direct transfers aren’t covered by KobaCart payment protection. KobaCart can’t
              see these transfers or refund them, so you confirm payments and send any refunds yourself.
            </p>
          </div>
          <Toggle on={s.transfer} onChange={(v) => set({ transfer: v })} label="Direct bank transfer" />
        </div>
        {s.transfer ? (
          <>
            {sameOk ? (
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  className="size-4 accent-emerald-600"
                  checked={s.same}
                  onChange={(e) => set({ same: e.target.checked })}
                />
                Use the same account as my KobaCart Pay payouts
              </label>
            ) : null}
            {sameOk && s.same ? null : (
              <div className="grid gap-2 rounded-xl border border-line p-4">
                <b className="text-sm">Account buyers transfer to</b>
                <BankFields
                  id="tb"
                  banks={p.banks}
                  value={s.transferBank}
                  name={s.transferName}
                  canLookup={p.canLookup}
                  onChange={(b, n) => set({ transferBank: b, transferName: n })}
                />
              </div>
            )}
          </>
        ) : null}
      </section>

      {both ? (
        <div className="flex flex-wrap items-center justify-between gap-3 px-1 py-1">
          <b className="text-[14.5px]">Show first at checkout</b>
          <div className="flex gap-1 rounded-lg border border-line bg-sub p-1">
            {(
              [
                ["ONLINE", "Pay online"],
                ["TRANSFER", "Direct transfer"],
              ] as const
            ).map(([k, l]) => (
              <button
                key={k}
                type="button"
                aria-pressed={s.first === k}
                onClick={() => set({ first: k })}
                className="rounded-md px-3 py-1.5 text-sm font-semibold text-muted aria-pressed:bg-navy-select aria-pressed:text-ink aria-pressed:shadow-[inset_0_0_0_1px_#0A1628]"
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {!s.online && !s.transfer ? (
        <p className="rounded-card bg-amber-50 p-4 text-sm font-semibold text-amber-900">
          Buyers can't pay yet. Turn on at least one way to pay.
        </p>
      ) : null}
      {msg ? (
        <p className={cn("text-sm font-semibold", msg.ok ? "text-emerald-deep" : "text-red-700")}>{msg.t}</p>
      ) : null}
      <div className="grid grid-cols-2 gap-2.5">
        <a href={p.storeUrl} target="_blank" rel="noopener" className={cn(btn.ghost, "h-11 text-sm")}>
          See the buyer&apos;s checkout
        </a>
        <button type="submit" className={cn(btn.primary, "h-11 text-sm")} disabled={pending}>
          {pending ? "Saving…" : "Save payment settings"}
        </button>
      </div>
    </form>
  );
}
