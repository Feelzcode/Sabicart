"use client";

import { cn } from "@sabicart/ui";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState, useTransition } from "react";
import { btn, Field, Input } from "@/components/ui";
import {
  autoDeliveryWaitlist,
  deleteOption,
  type OptInput,
  saveFreeMin,
  saveOption,
  toggleOption,
} from "./actions";

type Method = "FIXED" | "QUOTE" | "RIDER" | "PICKUP";
type Opt = {
  id: string;
  name: string;
  method: Method;
  fee: number;
  lo: number | null;
  hi: number | null;
  areas: string[];
  eta: string;
  by: string;
  address: string;
  active: boolean;
};

const METHODS: [Method, string, string, string][] = [
  ["FIXED", "Fixed fee", "Buyer pays your set fee at checkout", "bg-emerald-100 text-emerald-800"],
  [
    "QUOTE",
    "Fee confirmed after order",
    "You send the exact fee after the order. The buyer pays it with a link",
    "bg-blue-100 text-blue-800",
  ],
  [
    "RIDER",
    "Buyer pays the rider",
    "Buyer pays your rider or courier when the order arrives",
    "bg-amber-100 text-amber-900",
  ],
  ["PICKUP", "Pickup", "Buyer collects the order from you", "bg-violet-100 text-violet-800"],
];
const FALLBACK: [Method, string, string, string] = [
  "FIXED",
  "Fixed fee",
  "",
  "bg-emerald-100 text-emerald-800",
];
const meta = (m: Method) => METHODS.find((x) => x[0] === m) ?? FALLBACK;

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", k);
    document.documentElement.style.overflow = "hidden";
    return () => {
      removeEventListener("keydown", k);
      document.documentElement.style.overflow = "";
    };
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-50 grid items-end sm:place-items-center"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        aria-label="Close"
        className="absolute inset-0 bg-slate-950/50"
        onClick={onClose}
      />
      <div className="relative max-h-[92dvh] w-full overflow-auto rounded-t-[20px] bg-surface p-5 pb-[calc(20px+env(safe-area-inset-bottom))] shadow-2xl sm:max-w-lg sm:rounded-[20px]">
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 className="text-xl font-extrabold tracking-tight">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-9 flex-none place-items-center rounded-full bg-sub text-lg"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function DeliveryView(p: {
  sym: string;
  country: string;
  plan: string;
  limit: number | null;
  upgrade: boolean;
  freeMin: number | null;
  storeAddress: string;
  auto: "live" | "soon" | "off";
  waitlisted: boolean;
  options: Opt[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  const [edit, setEdit] = useState<Opt | null>(null);
  const [freeOn, setFreeOn] = useState(p.freeMin != null);
  const [freeAmt, setFreeAmt] = useState(String(p.freeMin ?? 50000));
  const [sel, setSel] = useState(0);
  const money = (n: number) => `${p.sym}${n.toLocaleString("en-NG")}`;
  const range = (o: { lo: number | null; hi: number | null }) =>
    o.lo && o.hi
      ? `${money(o.lo)}–${money(o.hi)}`
      : o.lo
        ? `from ${money(o.lo)}`
        : o.hi
          ? `up to ${money(o.hi)}`
          : "";
  const used = p.options.filter((o) => o.active && o.method !== "PICKUP").length;
  const shown = p.options.filter((o) => o.active);
  const SAMPLE = 25000;
  const fixedFee = (o: Opt) => (freeOn && SAMPLE >= (Number(freeAmt) || 0) ? 0 : o.fee);

  const run = (
    fn: () => Promise<{ ok: boolean; error?: string; hidden?: boolean }>,
    done?: (r: { hidden?: boolean }) => void,
  ) =>
    start(async () => {
      setErr("");
      const r = await fn();
      if (!r.ok) return setErr(r.error ?? "Something went wrong.");
      done?.(r);
      router.refresh();
    });

  const sellerLine = (o: Opt) =>
    o.method === "FIXED"
      ? o.fee
        ? money(o.fee)
        : "Free"
      : o.method === "PICKUP"
        ? `Free · ${o.address || "Add your pickup address"}`
        : o.method === "RIDER"
          ? `Buyer pays the rider ${range(o)}`
          : `You send the fee after each order${range(o) ? ` · usually ${range(o)}` : ""}`;
  const buyerLine = (o: Opt) =>
    o.method === "FIXED"
      ? [o.eta, o.areas.join(", ")].filter(Boolean).join(" · ")
      : o.method === "QUOTE"
        ? `The seller sends your delivery fee after you order${range(o) ? `, usually ${range(o)}` : ""}. Pay it with a link, or cancel for a full refund.`
        : o.method === "RIDER"
          ? `Pay the rider ${range(o) || "directly"} when your order arrives${o.eta ? ` · ${o.eta}` : ""}.`
          : `Collect from ${o.address}${o.eta ? ` · ${o.eta}` : ""}`;
  const price = (o: Opt) =>
    o.method === "FIXED"
      ? fixedFee(o)
        ? money(fixedFee(o))
        : "Free"
      : o.method === "PICKUP"
        ? "Free"
        : o.method === "RIDER"
          ? "Pay rider"
          : "Fee sent later";
  const cur = shown[sel] ?? shown[0];

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start">
      <section className="grid gap-3 rounded-card border border-line bg-surface p-4 sm:p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-extrabold">Your delivery options</h2>
          {p.limit != null ? (
            <span className="whitespace-nowrap text-xs font-semibold text-muted">
              {used} of {p.limit} on {p.plan}
            </span>
          ) : null}
        </div>
        <p className="-mt-2 text-sm text-muted">
          Buyers choose one at checkout. Mix them freely: your own rider, a waybill company, buyer pays the
          rider, or pickup.
        </p>
        <ul className="grid gap-2.5">
          {p.options.map((o) => {
            const [, label, , tone] = meta(o.method);
            return (
              <li key={o.id} className="grid gap-1.5 rounded-[14px] border border-line bg-sub p-3.5">
                <div className={cn("flex flex-wrap items-center gap-2", !o.active && "opacity-60")}>
                  <b className="mr-auto text-[15px]">{o.name}</b>
                  <span
                    className={cn("whitespace-nowrap rounded-lg px-2 py-0.5 text-[11.5px] font-bold", tone)}
                  >
                    {label}
                  </span>
                </div>
                <div className={cn("text-sm font-semibold", !o.active && "opacity-60")}>{sellerLine(o)}</div>
                {o.areas.length ? (
                  <div className={cn("flex flex-wrap gap-1.5", !o.active && "opacity-60")}>
                    {o.areas.map((a) => (
                      <span key={a} className="rounded-lg border border-line bg-surface px-2 py-0.5 text-xs">
                        {a}
                      </span>
                    ))}
                  </div>
                ) : null}
                {o.eta || o.by ? (
                  <div className={cn("text-[13px] text-muted", !o.active && "opacity-60")}>
                    {[o.eta, o.by].filter(Boolean).join(" · ")}
                  </div>
                ) : null}
                <div className="mt-1 flex items-center gap-3 text-[13.5px] text-muted">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={o.active}
                    aria-label={`Show ${o.name} at checkout`}
                    disabled={pending}
                    onClick={() => run(() => toggleOption(o.id, !o.active))}
                    className={cn(
                      "relative h-[26px] w-11 flex-none rounded-full transition",
                      o.active ? "bg-emerald" : "bg-line",
                      "after:absolute after:top-[3px] after:size-5 after:rounded-full after:bg-white after:shadow after:transition-all",
                      o.active ? "after:left-[21px]" : "after:left-[3px]",
                    )}
                  />
                  <span className="flex-1">{o.active ? "Shown at checkout" : "Hidden from buyers"}</span>
                  <button
                    type="button"
                    className={cn(btn.ghost, "h-9 px-4 text-sm")}
                    onClick={() => setEdit(o)}
                  >
                    Edit
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
        {err && !edit ? <p className="text-sm font-semibold text-red-700">{err}</p> : null}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            className={cn(btn.ghost, "h-11 text-sm")}
            onClick={() =>
              setEdit({
                id: "",
                name: "",
                method: "FIXED",
                fee: 0,
                lo: null,
                hi: null,
                areas: [],
                eta: "",
                by: "",
                address: p.storeAddress,
                active: true,
              })
            }
          >
            + Add delivery option
          </button>
          <button
            type="button"
            className={cn(btn.primary, "h-11 text-sm")}
            disabled={pending}
            onClick={() => run(() => saveFreeMin(freeOn, Number(freeAmt) || 0))}
          >
            {pending ? "Saving…" : "Save changes"}
          </button>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <button
            type="button"
            role="switch"
            aria-checked={freeOn}
            aria-label="Free fixed-fee delivery on orders above an amount"
            onClick={() => setFreeOn(!freeOn)}
            className={cn(
              "relative h-[26px] w-11 flex-none rounded-full transition",
              freeOn ? "bg-emerald" : "bg-line",
              "after:absolute after:top-[3px] after:size-5 after:rounded-full after:bg-white after:shadow after:transition-all",
              freeOn ? "after:left-[21px]" : "after:left-[3px]",
            )}
          />
          <span className="min-w-[140px] flex-1 text-[14.5px]">Free fixed-fee delivery on orders above</span>
          <label
            className={cn(
              "flex h-11 w-[140px] items-center gap-1.5 rounded-xl border-[1.5px] border-line bg-canvas px-3 focus-within:border-emerald",
              !freeOn && "opacity-55",
            )}
          >
            <span className="text-sm font-semibold text-muted">{money(0).replace(/[\d.,\s]/g, "")}</span>
            <input
              aria-label="Free delivery minimum"
              inputMode="numeric"
              className="w-full min-w-0 bg-transparent text-[15px] outline-none"
              disabled={!freeOn}
              value={freeAmt}
              onChange={(e) => setFreeAmt(e.target.value.replace(/[^\d]/g, ""))}
            />
          </label>
        </div>
        {p.auto !== "off" ? (
          <div className="mt-2 rounded-2xl border border-line bg-[linear-gradient(160deg,rgba(34,211,238,.09),transparent)] p-4">
            <div className="flex gap-3">
              <span aria-hidden className="text-2xl leading-none">
                🚚
              </span>
              <div>
                <h3 className="flex flex-wrap items-center gap-2 text-[17px] font-extrabold">
                  KobaCart automatic delivery
                  {p.auto === "soon" ? (
                    <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                      Coming soon
                    </span>
                  ) : null}
                </h3>
                <p className="text-[13.5px] text-muted">
                  An extra service you can choose to use. Your own delivery options keep working either way,
                  and you don’t need an account with any courier.
                </p>
              </div>
            </div>
            <ul className="my-3 list-disc pl-5 text-sm leading-7">
              <li>Live courier prices at checkout</li>
              <li>Buyers choose a courier</li>
              <li>Book a pickup from your dashboard</li>
              <li>Printable waybill</li>
              <li>Tracking updates for you and the buyer</li>
            </ul>
            {p.waitlisted ? (
              <span className="text-sm font-semibold text-emerald-700">✓ We’ll tell you when it’s ready</span>
            ) : (
              <button
                type="button"
                className={cn(btn.ghost, "h-10 text-sm")}
                disabled={pending}
                onClick={() => run(autoDeliveryWaitlist)}
              >
                Tell me when it’s ready
              </button>
            )}
          </div>
        ) : null}
      </section>

      <section className="grid gap-3 rounded-card border border-line bg-surface p-4 sm:p-5">
        <h2 className="text-lg font-extrabold">What buyers see</h2>
        <p className="-mt-2 text-sm text-muted">At checkout, after they type their address:</p>
        <div className="grid gap-2">
          {shown.length ? (
            shown.map((o, i) => (
              <button
                key={o.id}
                type="button"
                aria-pressed={o === cur}
                onClick={() => setSel(i)}
                className={cn(
                  "flex gap-3 rounded-2xl border-[1.5px] p-3 text-left transition",
                  o === cur ? "border-emerald bg-emerald-50/50 dark:bg-emerald-500/10" : "border-line",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 size-5 flex-none rounded-full border-2",
                    o === cur ? "border-[6px] border-emerald" : "border-line",
                  )}
                />
                <span className="grid min-w-0 flex-1 gap-0.5">
                  <b className="text-[15px]">{o.name}</b>
                  <small className="text-[12.5px] leading-snug text-muted">{buyerLine(o)}</small>
                </span>
                <b className="max-w-24 flex-none text-right text-sm">{price(o)}</b>
              </button>
            ))
          ) : (
            <p className="text-sm text-muted">Turn on at least one option so buyers can check out.</p>
          )}
        </div>
        {cur ? (
          <div className="grid gap-1 rounded-[14px] border border-[#C9D6E8] bg-[#EAF0F8] p-4 text-sm text-navy dark:border-[#2B4166] dark:bg-[#16263F] dark:text-white">
            <b className="mb-1">Sample checkout</b>
            <div className="flex justify-between">
              <span>Sample item</span>
              <span>{money(SAMPLE)}</span>
            </div>
            <div className="flex justify-between">
              <span>Delivery</span>
              <span>
                {cur.method === "QUOTE"
                  ? "Sent after order"
                  : cur.method === "RIDER"
                    ? "Paid to the rider"
                    : price(cur)}
              </span>
            </div>
            <div className="mt-1 flex justify-between border-t border-[#C9D6E8] pt-2 font-extrabold dark:border-[#2B4166]">
              <span>Buyer pays now</span>
              <span>{money(SAMPLE + (cur.method === "FIXED" ? fixedFee(cur) : 0))}</span>
            </div>
            <small className="mt-1 opacity-80">
              {cur.method === "QUOTE"
                ? "The buyer pays the delivery fee later, with the link you send from Orders."
                : cur.method === "RIDER"
                  ? `The buyer pays the rider ${range(cur)} directly. KobaCart doesn’t handle this money.`
                  : freeOn
                    ? `Fixed-fee delivery is free on orders from ${money(Number(freeAmt) || 0)}.`
                    : ""}
            </small>
          </div>
        ) : null}
      </section>

      {edit ? (
        <Editor
          key={edit.id || "new"}
          o={edit}
          sym={p.sym}
          pending={pending}
          err={err}
          onClose={() => {
            setEdit(null);
            setErr("");
          }}
          onSave={(v) =>
            run(
              () => saveOption(v),
              (r) => {
                setEdit(null);
                if (r.hidden)
                  setErr(
                    `Saved as hidden: you've used all ${p.limit} delivery options on ${p.plan}.${p.upgrade ? " Hide one, or upgrade for more." : ""}`,
                  );
              },
            )
          }
          onDelete={() =>
            run(
              () => deleteOption(edit.id),
              () => setEdit(null),
            )
          }
        />
      ) : null}
    </div>
  );
}

function Editor({
  o,
  sym,
  pending,
  err,
  onClose,
  onSave,
  onDelete,
}: {
  o: Opt;
  sym: string;
  pending: boolean;
  err: string;
  onClose: () => void;
  onSave: (v: OptInput) => void;
  onDelete: () => void;
}) {
  const [m, setM] = useState<Method>(o.method);
  const [areas, setAreas] = useState<string[]>(o.areas);
  const [area, setArea] = useState("");
  const isNew = !o.id;
  const addArea = (raw: string) => {
    const add = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (add.length) setAreas((a) => [...new Set([...a, ...add])].slice(0, 30));
    setArea("");
  };
  const num = (v: FormDataEntryValue | null) => {
    const n = Number(String(v ?? "").replace(/[^\d.]/g, ""));
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  return (
    <Sheet title={isNew ? "Add a delivery option" : "Edit delivery option"} onClose={onClose}>
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const pend = area.trim()
            ? [
                ...new Set([
                  ...areas,
                  ...area
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean),
                ]),
              ]
            : areas;
          onSave({
            id: o.id || undefined,
            name: String(f.get("name") ?? ""),
            method: m,
            fee: num(f.get("fee")) ?? 0,
            lo: num(f.get("lo")),
            hi: num(f.get("hi")),
            areas: m === "PICKUP" ? [] : pend,
            eta: String(f.get("eta") ?? ""),
            by: String(f.get("by") ?? ""),
            address: String(f.get("address") ?? ""),
            active: o.active,
          });
        }}
      >
        <Field label="Name buyers see" htmlFor="dn">
          <Input
            id="dn"
            name="name"
            defaultValue={o.name}
            maxLength={40}
            placeholder="e.g. Same-day bike, Interstate waybill"
            required
          />
        </Field>
        <fieldset className="grid gap-2">
          <legend className="mb-1.5 text-sm font-bold">How the buyer pays for delivery</legend>
          {METHODS.map(([k, t, d]) => (
            <label
              key={k}
              className={cn(
                "flex cursor-pointer gap-3 rounded-2xl border-[1.5px] p-3",
                m === k ? "border-navy bg-navy-select" : "border-line",
              )}
            >
              <input
                type="radio"
                name="method"
                value={k}
                checked={m === k}
                onChange={() => setM(k)}
                className="sr-only"
              />
              <span
                className={cn(
                  "mt-0.5 size-5 flex-none rounded-full border-2",
                  m === k ? "border-[6px] border-emerald" : "border-line",
                )}
              />
              <span className="grid gap-0.5">
                <b className="text-[14.5px]">{t}</b>
                <small className="text-[12.5px] text-muted">{d}</small>
              </span>
            </label>
          ))}
        </fieldset>
        {m === "FIXED" ? (
          <Field label={`Delivery fee (${sym})`} hint="Enter 0 for free delivery." htmlFor="df">
            <Input id="df" name="fee" inputMode="numeric" defaultValue={o.fee || ""} placeholder="0" />
          </Field>
        ) : m === "PICKUP" ? (
          <Field label="Pickup address" htmlFor="da">
            <Input
              id="da"
              name="address"
              defaultValue={o.address}
              placeholder="e.g. 14 Ogui Road, Enugu"
              required
            />
          </Field>
        ) : (
          <Field
            label={
              m === "RIDER"
                ? `What the rider usually charges (${sym})`
                : `Usual delivery fee (${sym}), optional`
            }
            hint={
              m === "RIDER"
                ? "Buyers see this range so the rider’s charge isn’t a surprise. They pay the rider directly; KobaCart doesn’t handle this money."
                : "Buyers see this as a guide. After each order you send the exact fee from Orders, and the buyer pays it with a link."
            }
          >
            <div className="flex items-center gap-2">
              <Input
                name="lo"
                aria-label="From"
                inputMode="numeric"
                defaultValue={o.lo ?? ""}
                placeholder="From"
              />
              <span className="text-sm text-muted">to</span>
              <Input
                name="hi"
                aria-label="To"
                inputMode="numeric"
                defaultValue={o.hi ?? ""}
                placeholder="To"
              />
            </div>
          </Field>
        )}
        {m !== "PICKUP" ? (
          <Field label="Areas covered (optional)" htmlFor="dar">
            <div className="flex flex-wrap gap-1.5 rounded-button border-[1.5px] border-line bg-surface p-2 focus-within:border-emerald">
              {areas.map((a) => (
                <span
                  key={a}
                  className="inline-flex items-center gap-1 rounded-lg border border-line bg-sub py-0.5 pr-1 pl-2.5 text-[13.5px]"
                >
                  {a}
                  <button
                    type="button"
                    aria-label={`Remove ${a}`}
                    className="grid size-6 place-items-center rounded-md text-muted hover:bg-line"
                    onClick={() => setAreas(areas.filter((x) => x !== a))}
                  >
                    ×
                  </button>
                </span>
              ))}
              <input
                id="dar"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    addArea(area);
                  }
                }}
                onBlur={() => area.trim() && addArea(area)}
                placeholder={areas.length ? "Add another" : "Type an area, then press Enter"}
                className="h-8 min-w-[150px] flex-1 bg-transparent px-1.5 text-[15px] text-ink outline-none"
              />
            </div>
          </Field>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={m === "PICKUP" ? "When it’s ready" : "Delivery time"} htmlFor="de">
            <Input
              id="de"
              name="eta"
              defaultValue={o.eta}
              maxLength={40}
              placeholder={m === "PICKUP" ? "e.g. Ready the next day" : "e.g. Same day, 2–4 days"}
            />
          </Field>
          {m !== "PICKUP" ? (
            <Field label="Delivered by (optional)" htmlFor="db">
              <Input
                id="db"
                name="by"
                defaultValue={o.by}
                maxLength={60}
                placeholder="e.g. Our rider, GIG Logistics"
              />
            </Field>
          ) : null}
        </div>
        {err ? (
          <p className="text-sm font-semibold text-red-700" role="alert">
            {err}
          </p>
        ) : null}
        <button type="submit" className={cn(btn.primary, "w-full")} disabled={pending}>
          {pending ? "Saving…" : isNew ? "Add option" : "Save option"}
        </button>
        {!isNew ? (
          <button
            type="button"
            className={cn(btn.ghost, "w-full text-red-700")}
            disabled={pending}
            onClick={onDelete}
          >
            Delete option
          </button>
        ) : null}
      </form>
    </Sheet>
  );
}
