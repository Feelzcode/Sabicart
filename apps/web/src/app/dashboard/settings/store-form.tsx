"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { btn } from "@/components/ui";
import { saveStoreDetails } from "./actions";
import { Card, F, input } from "./ui";

const RET = [
  ["NO_RETURNS", "No returns"],
  ["EXCHANGE_7_DAYS", "Exchange within 7 days"],
  ["REFUND_7_DAYS", "Refund within 7 days"],
  ["CUSTOM", "Custom"],
] as const;

export function StoreForm(p: {
  name: string;
  host: string;
  category: string;
  country: string;
  currency: string;
  locked: boolean;
  description: string;
  supportEmail: string;
  address: string;
  returnPolicy: string;
  returnPolicyText: string;
  orderPrefix: string;
  nextNumber: number;
}) {
  const router = useRouter();
  const [ret, setRet] = useState(p.returnPolicy);
  const [prefix, setPrefix] = useState(p.orderPrefix);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const g = (k: string) => String(f.get(k) ?? "");
        setMsg(null);
        start(async () => {
          const r = await saveStoreDetails({
            name: g("name"),
            description: g("description"),
            supportEmail: g("supportEmail"),
            address: g("address"),
            returnPolicy: ret as (typeof RET)[number][0],
            returnPolicyText: g("returnPolicyText"),
            orderPrefix: prefix,
          });
          setMsg(r.ok ? { t: "Changes saved", ok: true } : { t: r.error, ok: false });
          if (r.ok) router.refresh();
        });
      }}
    >
      <Card
        title="Store details"
        desc={
          <>
            Shown to buyers on your store, receipts and emails. For colours, fonts and banners, use{" "}
            <a className="text-emerald" href="/dashboard/customise">
              Customise store
            </a>
            .
          </>
        }
      >
        <F label="Store name" htmlFor="sd1">
          <input id="sd1" name="name" defaultValue={p.name} maxLength={60} className={input} />
        </F>
        <F
          label="Store link"
          hint={
            <>
              Your link can&apos;t be changed, so links you&apos;ve shared keep working.{" "}
              <a className="text-emerald" href="/dashboard/domains">
                Use your own domain
              </a>{" "}
              instead.
            </>
          }
        >
          <div className="flex h-12 items-center rounded-xl border-[1.5px] border-line bg-sub px-3.5 text-[15px] text-muted">
            {p.host}
          </div>
        </F>
        <div className="grid gap-3 lg:grid-cols-2">
          <F label="Category">
            <div className="flex h-12 items-center rounded-xl border-[1.5px] border-line bg-sub px-3.5 text-[15px] text-muted">
              {p.category}
            </div>
          </F>
          <F label="Country and currency">
            <div className="flex h-12 items-center gap-2 rounded-xl border-[1.5px] border-line bg-sub px-3.5 text-[15px] text-muted">
              {p.country} · {p.currency}
              <small className="ml-auto text-xs">
                {p.locked ? "Fixed after your first sale" : "Fixed at your first sale"}
              </small>
            </div>
          </F>
        </div>
        <F
          label="Short description"
          htmlFor="sd4"
          hint="Shown under your store name and in link previews. 70 characters max."
        >
          <textarea
            id="sd4"
            name="description"
            rows={2}
            maxLength={70}
            defaultValue={p.description}
            className="w-full resize-y rounded-xl border-[1.5px] border-line bg-canvas px-3.5 py-3 text-[15px] outline-none focus:border-emerald"
          />
        </F>
        <div className="grid gap-3 lg:grid-cols-2">
          <F label="Support email" htmlFor="sd5">
            <input
              id="sd5"
              name="supportEmail"
              type="email"
              defaultValue={p.supportEmail}
              className={input}
            />
          </F>
          <F label="Pickup / business address" htmlFor="sd6">
            <input id="sd6" name="address" defaultValue={p.address} maxLength={200} className={input} />
          </F>
        </div>
        <F label="Returns and exchange policy">
          <div className="flex flex-wrap gap-1.5">
            {RET.map(([k, n]) => (
              <button
                key={k}
                type="button"
                aria-pressed={ret === k}
                onClick={() => setRet(k)}
                className="h-9 rounded-[10px] border-[1.5px] border-line bg-canvas px-3 text-[13px] font-bold transition aria-pressed:border aria-pressed:border-navy-line aria-pressed:bg-navy-select"
              >
                {n}
              </button>
            ))}
          </div>
          {ret === "CUSTOM" ? (
            <textarea
              name="returnPolicyText"
              rows={3}
              maxLength={400}
              defaultValue={p.returnPolicyText}
              placeholder="e.g. Exchanges within 14 days if the item is unworn with tags"
              aria-label="Your returns policy"
              className="mt-2.5 w-full resize-y rounded-xl border-[1.5px] border-line bg-canvas px-3.5 py-3 text-[15px] outline-none focus:border-emerald"
            />
          ) : null}
        </F>
        <div className="flex items-center justify-between gap-4 pt-1">
          <div>
            <b className="block text-[14.5px]">Order number prefix</b>
            <small className="text-[13px] text-muted">
              Orders look like {prefix || "SC"}-{p.nextNumber}
            </small>
          </div>
          <input
            aria-label="Order number prefix"
            value={prefix}
            onChange={(e) =>
              setPrefix(
                e.target.value
                  .toUpperCase()
                  .replace(/[^A-Z]/g, "")
                  .slice(0, 4),
              )
            }
            className="h-11 w-[110px] rounded-xl border-[1.5px] border-line bg-canvas px-3 text-[15px] font-bold outline-none focus:border-emerald"
          />
        </div>
        <div className="mt-2 flex items-center justify-end gap-3 border-t border-line pt-4">
          {msg ? (
            <p className={`text-sm font-semibold ${msg.ok ? "text-emerald-deep" : "text-red-700"}`}>
              {msg.t}
            </p>
          ) : null}
          <button type="submit" disabled={pending} className={`${btn.primary} h-11`}>
            {pending ? "Saving…" : "Save changes"}
          </button>
        </div>
      </Card>
    </form>
  );
}
