"use client";

import { cn } from "@sabicart/ui";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState, useTransition } from "react";
import { btn, Field, Input, Select } from "@/components/ui";
import { deliveryTransferAction, sellerRefundedAction, sendDeliveryFeeAction, updateOrder } from "./actions";

export type CardOrder = {
  id: string;
  reference: string;
  when: string;
  status: string;
  method: string;
  late: boolean;
  total: string;
  totalPlain: string;
  customer: string;
  phone: string;
  email: string | null;
  zone: string;
  address: string | null;
  note: string | null;
  receipts: string[];
  buyerSaysPaid: boolean;
  holdLeft: number | null;
  ship: string | null;
  items: {
    name: string;
    q: number;
    opts: string;
    answers: { label: string; answer: string }[];
    price: string;
    img: string | null;
  }[];
  delivery: {
    method: string;
    status: string | null;
    due: string | null;
    courier: string | null;
    eta: string | null;
    note: string | null;
    ref: string | null;
    range: string | null;
    until: string | null;
    receipts: string[];
    link: string | null;
  };
  refund: { status: string; amount: string } | null;
  problem: { stage: string; open: boolean } | null;
};

/** Badge colours from the preview. */
const P = {
  paid: "bg-emerald text-white",
  done: "bg-emerald/14 text-[#047857]",
  q: "bg-[#DBEAFE] text-[#1D4ED8]",
  rep: "bg-[#FEE2E2] text-[#B91C1C]",
  ship: "bg-[rgba(139,92,246,.15)] text-[#7C3AED]",
  wait: "bg-[#FEF3C7] text-[#92400E]",
  x: "bg-[#F1F5F9] text-[#64748B]",
};
const CASE_PILL: Record<string, [string, string]> = {
  OPEN: ["Problem reported", P.rep],
  OFFERED: ["Offer sent · waiting for buyer", P.q],
  DECLINED: ["Buyer declined your offer", P.rep],
  ESCALATED: ["KobaCart is reviewing", P.q],
  REFUND: ["Resolved · refund", P.x],
  REPLACEMENT: ["Resolved · replacement", P.x],
  SELLER_WON: ["Closed · in your favour", P.x],
  WITHDRAWN: ["Closed by the buyer", P.x],
};

const REFUND_PILL: Record<string, [string, string]> = {
  PROCESSING: ["Cancelled · Refund processing", P.x],
  FAILED: ["Cancelled · Refund processing", P.x],
  REFUNDED: ["Cancelled · Refunded", P.x],
  SELLER_TO_REFUND: ["Cancelled · You need to refund", P.wait],
  SELLER_SENT: ["Refund sent · Buyer to confirm", P.x],
  DISPUTED: ["Refund disputed", P.wait],
};

const COURIERS = [
  "GIG Logistics",
  "ABC Transport",
  "GUO Transport",
  "God is Good Motors",
  "Peace Mass Transit",
  "Chisco Transport",
  "Other",
];
const ETAS = ["Today", "Tomorrow", "In 2–3 days", "In 3–5 days", "In 5–7 days"];

function pill(o: CardOrder): [string, string] {
  if (o.problem) return CASE_PILL[o.problem.stage] ?? ["Problem reported", P.rep];
  if (o.status === "CANCELLED" && o.refund) return REFUND_PILL[o.refund.status] ?? ["Cancelled", P.x];
  if ((o.status === "PAID" || o.status === "PACKED") && o.delivery.status && o.delivery.status !== "PAID")
    return o.delivery.status === "NEEDED"
      ? ["Paid · Needs delivery fee", P.wait]
      : o.delivery.status === "SENT"
        ? ["Waiting for delivery fee", P.q]
        : ["Delivery fee · Check transfer", P.wait];
  switch (o.status) {
    case "AWAITING_PAYMENT":
      if (o.method === "PAYSTACK") return ["Buyer is paying online", P.x];
      if (o.method === "BANK_TRANSFER")
        return o.buyerSaysPaid
          ? [
              o.receipts.some(Boolean) ? "Bank transfer · Receipt uploaded" : "Transfer · Buyer says paid",
              P.wait,
            ]
          : ["Awaiting transfer", P.x];
      return ["Confirm with buyer", P.wait];
    case "PAID":
    case "PACKED":
      return [
        o.method === "BANK_TRANSFER"
          ? "Paid · Bank transfer"
          : o.method === "PAYSTACK"
            ? o.status === "PACKED"
              ? "Paid · Packed"
              : "Paid · Paystack"
            : "Paid",
        P.paid,
      ];
    case "SHIPPED":
      return ["Shipped", P.ship];
    case "DELIVERED":
      return ["Delivered", P.done];
    case "CANCELLED":
      return ["Cancelled", P.x];
    default:
      return [o.status, P.x];
  }
}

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

export function OrderCard({ o }: { o: CardOrder }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [sheet, setSheet] = useState<null | "pay" | "ship" | "cancel" | "fee" | "feeSent" | "dcheck">(null);
  const [err, setErr] = useState("");
  const [m, setM] = useState<"RIDER" | "WAYBILL" | "PICKUP">("RIDER");
  const first = o.customer.split(" ")[0];
  const [label, tone] = pill(o);

  const run = (to: string, ship?: Record<string, string>, then?: () => void) =>
    start(async () => {
      setErr("");
      const r = await updateOrder(o.id, to as never, ship as never);
      if (!r.ok) return setErr(r.error);
      then ? then() : setSheet(null);
      router.refresh();
    });

  const act = (fn: () => Promise<{ ok: true } | { ok: false; error: string }>, then?: () => void) =>
    start(async () => {
      setErr("");
      const r = await fn();
      if (!r.ok) return setErr(r.error);
      then ? then() : setSheet(null);
      router.refresh();
    });
  const d = o.delivery;
  const feeWait = (o.status === "PAID" || o.status === "PACKED") && d.status && d.status !== "PAID";
  const payMsg = d.due
    ? `Hi ${first}, your delivery fee for order ${o.reference} is ${d.due} with ${d.courier ?? ""} (${d.eta ?? ""}). Reference ${d.ref ?? ""}. Pay here: ${d.link ?? ""}`
    : "";

  const wa = `https://wa.me/${o.phone.replace(/\D/g, "")}?text=${encodeURIComponent(`Hi ${first}, this is about your order ${o.reference}.`)}`;
  const open = ["AWAITING_PAYMENT", "PAID", "PACKED"].includes(o.status);

  return (
    <article
      className={cn(
        "grid gap-3 rounded-[16px] border bg-surface p-3.5 transition duration-300 ease-[var(--ease-out)] hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(15,23,42,.08)] motion-reduce:hover:translate-y-0",
        o.status === "PAID" ? "border-emerald/55" : "border-line",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm">
          <b>#{o.reference}</b> <span className="text-muted">· {o.when}</span>
          {o.late ? (
            <em className="ml-2 rounded-md bg-amber-100 px-1.5 py-0.5 text-xs font-bold not-italic text-amber-900">
              Overdue
            </em>
          ) : null}
        </span>
        <span className={cn("rounded-[9px] px-[9px] py-1 text-center text-[11.5px] font-bold", tone)}>
          {label}
        </span>
      </div>
      <div className="grid grid-cols-[1fr_1fr_auto] items-center gap-3 border-b border-line pb-3">
        <div className="min-w-0">
          <small className="block text-xs text-muted">Customer</small>
          <b className="block truncate text-sm">{o.customer}</b>
        </div>
        <div className="min-w-0">
          <small className="block text-xs text-muted">Delivery</small>
          <b className="block truncate text-sm">{o.zone}</b>
        </div>
        <a
          href={wa}
          target="_blank"
          rel="noopener"
          aria-label={`Chat with ${o.customer} on WhatsApp`}
          className="grid size-8 place-items-center rounded-full bg-[#25D366] text-sm font-extrabold text-white"
        >
          W
        </a>
      </div>
      <ul className="grid gap-2">
        {o.items.map((i, k) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: order lines never reorder
          <li key={k} className="flex items-start gap-3">
            {i.img ? (
              // biome-ignore lint/performance/noImgElement: small remote thumbnail
              <img
                src={i.img}
                alt=""
                className="h-[60px] w-[52px] flex-none rounded-[9px] bg-sub object-cover object-top"
              />
            ) : (
              <span className="h-[60px] w-[52px] flex-none rounded-[9px] bg-sub" />
            )}
            <span className="min-w-0 flex-1 text-sm">
              {i.q}× {i.name} {i.opts ? <small className="text-muted">({i.opts})</small> : null}
              {i.answers.map((a) => (
                <span key={a.label} className="mt-1 block rounded-md bg-sub px-2 py-1 text-[13px]">
                  <b className="font-semibold">{a.label}:</b>{" "}
                  <span className="whitespace-pre-wrap">{a.answer}</span>
                </span>
              ))}
            </span>
            <b className="text-sm">{i.price}</b>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted">Total</span>
        <b>{o.total}</b>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer font-semibold text-muted">Buyer details</summary>
        <dl className="mt-2 grid gap-1 text-[13.5px]">
          <div>
            <dt className="inline text-muted">Phone: </dt>
            <dd className="inline">{o.phone}</dd>
          </div>
          {o.email ? (
            <div>
              <dt className="inline text-muted">Email: </dt>
              <dd className="inline">{o.email}</dd>
            </div>
          ) : null}
          {o.address ? (
            <div>
              <dt className="inline text-muted">Address: </dt>
              <dd className="inline">{o.address}</dd>
            </div>
          ) : null}
          {o.note ? (
            <div>
              <dt className="inline text-muted">Note: </dt>
              <dd className="inline">{o.note}</dd>
            </div>
          ) : null}
        </dl>
      </details>
      {o.ship ? (
        <div className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-900">🚚 {o.ship}</div>
      ) : null}
      {!o.ship && o.status !== "CANCELLED" && d.method === "RIDER" ? (
        <div className="rounded-lg bg-sub px-3 py-2 text-sm text-muted">
          🛵 {first} pays the rider{d.range ? ` ${d.range}` : ""} on delivery.
        </div>
      ) : null}
      {feeWait ? (
        <div className="rounded-lg bg-sub px-3 py-2 text-sm leading-snug text-muted">
          {d.status === "NEEDED"
            ? `📦 Send the delivery fee so ${first} can pay it${d.range ? ` (your usual fee: ${d.range})` : ""}.`
            : d.status === "SENT"
              ? `⏳ ${d.due} with ${d.courier} sent · ref ${d.ref}. ${first} has until ${d.until} to pay.`
              : `${first} says they transferred ${d.due} with reference ${d.ref}. Check your bank app before confirming. A screenshot isn’t proof.`}
        </div>
      ) : null}
      {d.status === "PAID" && d.due && o.status !== "CANCELLED" ? (
        <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          ✓ Delivery fee of {d.due} paid{d.courier ? ` · ${d.courier}` : ""}
        </div>
      ) : null}
      {o.status === "CANCELLED" && o.refund ? (
        <div className="rounded-lg bg-sub px-3 py-2 text-sm leading-snug text-muted">
          {o.refund.status === "SELLER_TO_REFUND"
            ? `${first} paid you by direct transfer, so you need to send the ${o.refund.amount} back. Then tap “I’ve refunded”.`
            : o.refund.status === "SELLER_SENT"
              ? `You marked the ${o.refund.amount} refund as sent. Waiting for ${first} to confirm.`
              : o.refund.status === "DISPUTED"
                ? `${first} says the refund hasn’t arrived. KobaCart support will contact you. Have your transfer receipt ready.`
                : o.refund.status === "REFUNDED"
                  ? `${o.refund.amount} refunded to ${first}.`
                  : `KobaCart is refunding ${o.refund.amount} to ${first} through Paystack.`}
        </div>
      ) : null}
      {o.status === "AWAITING_PAYMENT" &&
      o.method === "BANK_TRANSFER" &&
      !o.buyerSaysPaid &&
      o.holdLeft !== null ? (
        <p className="text-[13px] text-muted">
          Stock is held for this order.{" "}
          {o.holdLeft > 0
            ? `${o.holdLeft} h left to pay.`
            : "It's cancelled automatically soon if the buyer doesn't pay."}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {o.problem ? (
          <a
            href={`/dashboard/problems/${o.id}`}
            className={cn(
              o.problem.open ? btn.primary : btn.ghost,
              "h-11 flex-1 text-sm",
              !o.problem.open && "border-[1.5px] border-line bg-surface",
            )}
          >
            {o.problem.open ? "View problem" : "View case"}
          </a>
        ) : null}
        {o.status === "AWAITING_PAYMENT" && o.method === "PAYSTACK" ? (
          <span className="text-sm text-muted">Waiting for Paystack. This updates by itself.</span>
        ) : o.status === "AWAITING_PAYMENT" ? (
          <button type="button" className={cn(btn.primary, "h-11 flex-1")} onClick={() => setSheet("pay")}>
            {o.method === "BANK_TRANSFER" ? "Check & confirm payment" : "Confirm payment"}
          </button>
        ) : feeWait && d.status === "NEEDED" ? (
          <button type="button" className={cn(btn.primary, "h-11 flex-1")} onClick={() => setSheet("fee")}>
            Send delivery fee
          </button>
        ) : feeWait && d.status === "SENT" ? (
          <>
            <button type="button" className={cn(btn.ghost, "h-11 flex-1")} onClick={() => setSheet("fee")}>
              Change fee
            </button>
            <button
              type="button"
              className={cn(btn.primary, "h-11 flex-1")}
              onClick={() => setSheet("feeSent")}
            >
              Share again
            </button>
          </>
        ) : feeWait && d.status === "CHECKING" ? (
          <button type="button" className={cn(btn.primary, "h-11 flex-1")} onClick={() => setSheet("dcheck")}>
            Check delivery fee transfer
          </button>
        ) : o.status === "PAID" || o.status === "PACKED" ? (
          <button type="button" className={cn(btn.primary, "h-11 flex-1")} onClick={() => setSheet("ship")}>
            Mark shipped
          </button>
        ) : o.status === "SHIPPED" ? (
          <button
            type="button"
            className={cn(btn.ghost, "h-11 flex-1")}
            disabled={pending}
            onClick={() => run("DELIVERED")}
          >
            {pending ? "Saving…" : "Mark delivered"}
          </button>
        ) : o.status === "CANCELLED" && o.refund?.status === "SELLER_TO_REFUND" ? (
          <button
            type="button"
            className={cn(btn.primary, "h-11 flex-1")}
            disabled={pending}
            onClick={() => act(() => sellerRefundedAction(o.id))}
          >
            {pending ? "Saving…" : `I’ve refunded ${first}`}
          </button>
        ) : (
          <span className="text-sm font-semibold text-muted">
            {o.status === "DELIVERED" ? "✓ Delivered" : "Cancelled"}
          </span>
        )}
      </div>
      {open ? (
        <button
          type="button"
          className="justify-self-start text-[13px] font-semibold text-muted underline"
          onClick={() => setSheet("cancel")}
        >
          Cancel order
        </button>
      ) : null}
      {err && !sheet ? <p className="text-sm font-semibold text-red-700">{err}</p> : null}

      {sheet === "pay" ? (
        <Sheet title={`Payment for #${o.reference}`} onClose={() => setSheet(null)}>
          {o.receipts.filter(Boolean).map((r) => (
            <a
              key={r}
              href={r}
              target="_blank"
              rel="noopener"
              className="mb-3 block overflow-hidden rounded-xl border border-line"
            >
              {/* biome-ignore lint/performance/noImgElement: buyer receipt */}
              <img src={r} alt="Transfer receipt from the buyer" className="max-h-80 w-full object-contain" />
            </a>
          ))}
          <div className="mb-4 flex gap-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-950">
            <span aria-hidden>⚠️</span>
            <span>
              <b>Check your bank app first.</b> Look for <b>{o.totalPlain}</b>
              {o.method === "BANK_TRANSFER" ? (
                <>
                  {" "}
                  with the note <b>{o.reference}</b>
                </>
              ) : null}
              . A screenshot alone isn't proof of payment.
            </span>
          </div>
          <button
            type="button"
            className={cn(btn.primary, "w-full")}
            disabled={pending}
            onClick={() => run("PAID", undefined, () => setSheet("ship"))}
          >
            {pending ? "Saving…" : "I've received it · Confirm"}
          </button>
          <p className="mt-2 text-center text-[13px] text-muted">
            {first} gets an email that their payment is confirmed.
          </p>
          {err ? <p className="mt-2 text-sm font-semibold text-red-700">{err}</p> : null}
        </Sheet>
      ) : null}

      {sheet === "ship" ? (
        <Sheet title={`Mark #${o.reference} on the way`} onClose={() => setSheet(null)}>
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              run("SHIPPED", {
                method: m,
                carrier: String(f.get("carrier") ?? ""),
                contact: String(f.get("contact") ?? ""),
                eta: String(f.get("eta") ?? ""),
              });
            }}
          >
            <p className="-mt-2 text-sm text-muted">
              {first} gets the delivery details by email
              {o.email ? "" : " (no email on this order; share on WhatsApp instead)"}.
            </p>
            <fieldset className="grid grid-cols-3 gap-1 rounded-xl bg-sub p-1">
              <legend className="sr-only">How it's going out</legend>
              {(
                [
                  ["RIDER", "Dispatch rider"],
                  ["WAYBILL", "Waybill / courier"],
                  ["PICKUP", "Store pickup"],
                ] as const
              ).map(([k, l]) => (
                <label
                  key={k}
                  className={cn(
                    "cursor-pointer rounded-lg px-2 py-2.5 text-center text-[13px] font-bold",
                    m === k ? "bg-navy-select text-ink shadow-[inset_0_0_0_1px_#0A1628]" : "text-muted",
                  )}
                >
                  <input
                    type="radio"
                    name="m"
                    value={k}
                    checked={m === k}
                    onChange={() => setM(k)}
                    className="sr-only"
                  />
                  {l}
                </label>
              ))}
            </fieldset>
            {m === "RIDER" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Rider name" htmlFor="carrier">
                  <Input id="carrier" name="carrier" placeholder="e.g. Tunde A." />
                </Field>
                <Field label="Rider phone" hint="Shared with the buyer" htmlFor="contact">
                  <Input id="contact" name="contact" inputMode="tel" placeholder="0803 123 4567" />
                </Field>
              </div>
            ) : m === "WAYBILL" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Company" htmlFor="carrier">
                  <Select id="carrier" name="carrier">
                    {COURIERS.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Waybill number" htmlFor="contact">
                  <Input id="contact" name="contact" placeholder="e.g. GIG-99482" />
                </Field>
              </div>
            ) : (
              <p className="text-sm text-muted">{first} is told the order is ready to collect.</p>
            )}
            {m !== "PICKUP" ? (
              <Field label="Estimated delivery" htmlFor="eta">
                <Select id="eta" name="eta" defaultValue={m === "WAYBILL" ? "In 3–5 days" : "Tomorrow"}>
                  {ETAS.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </Select>
              </Field>
            ) : null}
            <button type="submit" className={cn(btn.primary, "w-full")} disabled={pending}>
              {pending ? "Saving…" : "Confirm & notify buyer"}
            </button>
            <a
              className="text-center text-sm font-semibold text-muted underline"
              href={wa}
              target="_blank"
              rel="noopener"
            >
              Or message {first} on WhatsApp
            </a>
            {err ? <p className="text-sm font-semibold text-red-700">{err}</p> : null}
          </form>
        </Sheet>
      ) : null}

      {sheet === "fee" ? (
        <Sheet title={`Delivery fee for #${o.reference}`} onClose={() => setSheet(null)}>
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              act(
                () =>
                  sendDeliveryFeeAction(o.id, {
                    fee: Number(String(f.get("fee") ?? "").replace(/[^\d.]/g, "")),
                    courier: String(f.get("courier") ?? ""),
                    eta: String(f.get("eta") ?? ""),
                    note: String(f.get("note") ?? ""),
                  }),
                () => setSheet("feeSent"),
              );
            }}
          >
            <p className="-mt-2 text-sm text-muted">
              {first} has paid for the items. Send the delivery fee and {first} pays it with a link, or
              cancels for a refund.
            </p>
            <dl className="grid gap-2 rounded-xl bg-sub p-3 text-sm">
              <div>
                <dt className="text-xs text-muted">Deliver to</dt>
                <dd className="font-bold">{o.address ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Option chosen</dt>
                <dd className="font-bold">{o.zone}</dd>
              </div>
              {d.range ? (
                <div>
                  <dt className="text-xs text-muted">Usual fee you set</dt>
                  <dd className="font-bold">{d.range}</dd>
                </div>
              ) : null}
            </dl>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Delivery fee" htmlFor="fee">
                <Input id="fee" name="fee" inputMode="numeric" required placeholder="e.g. 4500" />
              </Field>
              <Field label="Delivery time" htmlFor="eta">
                <Input id="eta" name="eta" required defaultValue={d.eta ?? "2–3 days"} />
              </Field>
            </div>
            <Field label="Courier or rider" hint={`Shown to ${first} before paying`} htmlFor="courier">
              <Input
                id="courier"
                name="courier"
                required
                defaultValue={d.courier ?? ""}
                placeholder="e.g. GIG Logistics"
              />
            </Field>
            <Field label={`Note to ${first}`} hint="Optional" htmlFor="note">
              <Input
                id="note"
                name="note"
                defaultValue={d.note ?? ""}
                placeholder="e.g. The waybill leaves on Monday"
              />
            </Field>
            <button type="submit" className={cn(btn.primary, "w-full")} disabled={pending}>
              {pending ? "Sending…" : d.status === "SENT" ? "Send the new fee" : `Send fee to ${first}`}
            </button>
            <p className="text-center text-[13px] text-muted">
              {first} has 48 hours to pay. If it isn’t paid, the order is cancelled and {first} is refunded.
            </p>
            {err ? <p className="text-sm font-semibold text-red-700">{err}</p> : null}
          </form>
        </Sheet>
      ) : null}

      {sheet === "feeSent" ? (
        <Sheet title={`Fee sent to ${first}`} onClose={() => setSheet(null)}>
          <div className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-900">
            ✓{" "}
            {o.email
              ? `${first} has an email with the payment link.`
              : `${first} has no email on this order.`}{" "}
            Order #{o.reference} now waits for the delivery payment.
          </div>
          <p className="mb-2 text-sm font-bold">Also tell {first} on WhatsApp</p>
          <p className="mb-4 rounded-xl bg-[#DCF8C6] p-3 text-sm text-[#111]">{payMsg}</p>
          <a
            className={cn(btn.primary, "w-full")}
            href={`https://wa.me/${o.phone.replace(/\D/g, "")}?text=${encodeURIComponent(payMsg)}`}
            target="_blank"
            rel="noopener"
          >
            Share on WhatsApp
          </a>
        </Sheet>
      ) : null}

      {sheet === "dcheck" ? (
        <Sheet title={`Delivery fee for #${o.reference}`} onClose={() => setSheet(null)}>
          {d.receipts.map((r) => (
            <a
              key={r}
              href={r}
              target="_blank"
              rel="noopener"
              className="mb-3 block overflow-hidden rounded-xl border border-line"
            >
              {/* biome-ignore lint/performance/noImgElement: buyer receipt */}
              <img src={r} alt="Transfer receipt from the buyer" className="max-h-80 w-full object-contain" />
            </a>
          ))}
          <div className="mb-4 flex gap-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-950">
            <span aria-hidden>⚠️</span>
            <span>
              <b>Check your bank app first.</b> Look for <b>{d.due}</b> with the reference <b>{d.ref}</b>. A
              screenshot alone isn’t proof of payment.
            </span>
          </div>
          <button
            type="button"
            className={cn(btn.primary, "w-full")}
            disabled={pending}
            onClick={() => act(() => deliveryTransferAction(o.id, true))}
          >
            {pending ? "Saving…" : "I’ve received it"}
          </button>
          <button
            type="button"
            className={cn(btn.ghost, "mt-2 w-full")}
            disabled={pending}
            onClick={() => act(() => deliveryTransferAction(o.id, false))}
          >
            Not received · ask {first} to check
          </button>
          {err ? <p className="mt-2 text-sm font-semibold text-red-700">{err}</p> : null}
        </Sheet>
      ) : null}

      {sheet === "cancel" ? (
        <Sheet title={`Cancel #${o.reference}?`} onClose={() => setSheet(null)}>
          <p className="mb-4 text-sm text-muted">
            The items go back into stock{o.email ? ` and ${first} gets an email` : ""}. If {first} already
            paid, refund them yourself.
          </p>
          <button
            type="button"
            className={cn(btn.navy, "w-full bg-red-700 hover:bg-red-800")}
            disabled={pending}
            onClick={() => run("CANCELLED")}
          >
            {pending ? "Cancelling…" : "Cancel order"}
          </button>
          <button type="button" className={cn(btn.ghost, "mt-2 w-full")} onClick={() => setSheet(null)}>
            Keep order
          </button>
          {err ? <p className="mt-2 text-sm font-semibold text-red-700">{err}</p> : null}
        </Sheet>
      ) : null}
    </article>
  );
}
