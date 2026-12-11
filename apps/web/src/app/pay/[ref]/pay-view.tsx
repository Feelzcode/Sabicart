"use client";

import { cn } from "@sabicart/ui";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { btn } from "@/components/ui";
import { cancelOrder, payOnline, receiptUpload, refundAnswer, sentTransfer } from "./actions";

type View = {
  reference: string;
  store: string;
  wa: string | null;
  first: string;
  email: string | null;
  items: { name: string; q: number; opts: string; img: string | null }[];
  paid: string;
  status: string;
  delivery: {
    status: string | null;
    option: string;
    to: string | null;
    courier: string | null;
    eta: string | null;
    note: string | null;
    ref: string | null;
    fee: string | null;
    until: string | null;
  };
  refund: { status: string; amount: string } | null;
  paidBy: string;
  online: boolean;
  own: boolean;
  protect: boolean;
  bank: { bankName: string; accountNumber: string; accountName: string } | null;
  back: boolean;
};

function Done({
  icon,
  tone,
  title,
  children,
}: {
  icon: string;
  tone: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid justify-items-center gap-2 text-center">
      <i className={cn("grid size-14 place-items-center rounded-full text-2xl font-bold not-italic", tone)}>
        {icon}
      </i>
      <h1 className="text-xl font-extrabold">{title}</h1>
      <div className="grid gap-2 text-[15px] text-slate-600">{children}</div>
    </div>
  );
}

export function PayView({ o, k }: { o: View; k: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  const [stage, setStage] = useState<"pay" | "bank" | "cancel">("pay");
  const [pick, setPick] = useState<"online" | "transfer">(o.online ? "online" : "transfer");
  const [receipt, setReceipt] = useState<string | null>(null);
  const [up, setUp] = useState(false);
  const d = o.delivery;
  const methods = [o.online && "online", o.bank && "transfer"].filter(Boolean) as ("online" | "transfer")[];
  const sellerRefunds = o.paidBy !== "PAYSTACK";

  const go = (fn: () => Promise<{ ok: boolean; error?: string; url?: string }>) =>
    start(async () => {
      setErr("");
      const r = await fn();
      if (!r.ok) return setErr(r.error ?? "Something went wrong. Please try again.");
      if (r.url) {
        location.href = r.url;
        return;
      }
      setStage("pay");
      router.refresh();
    });

  async function upload(file: File) {
    setUp(true);
    setErr("");
    try {
      const r = (await receiptUpload(o.reference, k)) as {
        ticket?: { url: string; fields: Record<string, string> };
      };
      if (!r.ticket)
        throw new Error("Receipt uploads aren't available yet. You can still tap “I’ve made the transfer”.");
      const fd = new FormData();
      for (const [a, b] of Object.entries(r.ticket.fields)) fd.append(a, b);
      fd.append("file", file);
      const res = await fetch(r.ticket.url, { method: "POST", body: fd });
      const j = (await res.json()) as { secure_url?: string };
      if (!res.ok || !j.secure_url) throw new Error("The receipt didn't upload. Please try again.");
      setReceipt(j.secure_url);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setUp(false);
    }
  }

  let body: React.ReactNode;
  if (o.refund) {
    const r = o.refund.status;
    body =
      r === "REFUNDED" ? (
        <Done icon="✓" tone="bg-emerald-100 text-emerald-700" title="Refunded">
          <p>
            {o.refund.amount} has been refunded for order <b>{o.reference}</b>. Depending on your bank, it can
            take a few working days to show.
          </p>
        </Done>
      ) : r === "PROCESSING" || r === "FAILED" ? (
        <Done icon="✕" tone="bg-red-100 text-red-700" title="Order cancelled">
          <p>
            Your refund of {o.refund.amount} is <b>processing</b>. We’ll email you when it’s been sent back to
            your card or account.
          </p>
        </Done>
      ) : r === "SELLER_TO_REFUND" ? (
        <Done icon="✕" tone="bg-red-100 text-red-700" title="Order cancelled">
          <p>
            You paid {o.store} by direct transfer, so{" "}
            <b>
              {o.store} sends your {o.refund.amount} back
            </b>
            . KobaCart can’t send this refund.
          </p>
          <p>We’ve asked {o.store} to refund you, and we’ll ask you to confirm when they say it’s done.</p>
          <button
            type="button"
            className={cn(btn.ghost, "mt-2 w-full")}
            disabled={pending}
            onClick={() => go(() => refundAnswer(o.reference, k, true))}
          >
            I’ve already got my refund
          </button>
        </Done>
      ) : r === "SELLER_SENT" ? (
        <Done icon="?" tone="bg-slate-100 text-slate-700" title="Did you get your refund?">
          <p>
            {o.store} says they’ve sent back your {o.refund.amount} for order <b>{o.reference}</b>.
          </p>
          <button
            type="button"
            className={cn(btn.primary, "mt-2 w-full")}
            disabled={pending}
            onClick={() => go(() => refundAnswer(o.reference, k, true))}
          >
            Yes, I got it
          </button>
          <button
            type="button"
            className={cn(btn.ghost, "w-full")}
            disabled={pending}
            onClick={() => go(() => refundAnswer(o.reference, k, false))}
          >
            No, it hasn’t arrived
          </button>
          <p className="text-[13px]">
            If it hasn’t arrived, KobaCart support will look into it with {o.store}.
          </p>
        </Done>
      ) : (
        <Done icon="…" tone="bg-amber-100 text-amber-800" title="We’re looking into it">
          <p>
            KobaCart support will contact you and {o.store} about the {o.refund.amount} refund for order{" "}
            <b>{o.reference}</b>.
          </p>
        </Done>
      );
  } else if (o.status === "CANCELLED") {
    body = (
      <Done icon="✕" tone="bg-red-100 text-red-700" title="Order cancelled">
        <p>
          Order {o.reference} was cancelled. Contact {o.store} if you have questions.
        </p>
      </Done>
    );
  } else if (d.status === "PAID") {
    body = (
      <Done icon="✓" tone="bg-emerald-100 text-emerald-700" title="Delivery fee paid">
        <p>
          {d.fee} for order <b>{o.reference}</b> (ref {d.ref}). {o.store} will send your order with{" "}
          {d.courier}.
        </p>
        {o.email ? <p>We’ve emailed your receipt.</p> : null}
      </Done>
    );
  } else if (d.status === "CHECKING") {
    body = (
      <Done icon="⏳" tone="bg-amber-100 text-amber-800" title={`Waiting for ${o.store} to confirm`}>
        <p>
          You said you transferred {d.fee} with reference <b>{d.ref}</b>.
        </p>
        <p>
          KobaCart can’t see direct transfers, so {o.store} checks their bank and confirms. We’ll email you
          when they do.
        </p>
      </Done>
    );
  } else if (d.status !== "SENT") {
    body = (
      <Done icon="…" tone="bg-slate-100 text-slate-700" title="Your delivery fee isn’t ready yet">
        <p>
          {o.store} hasn’t sent the delivery fee for order <b>{o.reference}</b> yet. We’ll email you as soon
          as it’s ready.
        </p>
      </Done>
    );
  } else if (stage === "cancel") {
    body = (
      <div className="grid gap-3">
        <h1 className="text-xl font-extrabold">Cancel order {o.reference}?</h1>
        <p className="text-[15px] text-slate-600">
          {o.store} won’t send the order, and you don’t pay any delivery fee.{" "}
          {sellerRefunds
            ? `You paid ${o.store} by direct transfer, so ${o.store} must send your ${o.paid} back.`
            : `KobaCart starts a refund of the ${o.paid} you paid.`}
        </p>
        <button
          type="button"
          className={cn(btn.navy, "w-full bg-red-700 hover:bg-red-800")}
          disabled={pending}
          onClick={() => go(() => cancelOrder(o.reference, k))}
        >
          {pending ? "Cancelling…" : "Yes, cancel the order"}
        </button>
        <button type="button" className={cn(btn.ghost, "w-full")} onClick={() => setStage("pay")}>
          Go back
        </button>
        {o.wa ? (
          <a
            className="text-center text-sm font-semibold text-slate-500 underline"
            href={`https://wa.me/${o.wa}`}
            target="_blank"
            rel="noopener"
          >
            Not sure about the fee? Message {o.store} on WhatsApp first
          </a>
        ) : null}
      </div>
    );
  } else if (stage === "bank" && o.bank) {
    body = (
      <div className="grid gap-3">
        <h1 className="text-xl font-extrabold">Transfer {d.fee}</h1>
        <p className="text-sm text-slate-600">
          Send exactly this amount to {o.store}, with the reference in your transfer note.
        </p>
        <dl className="grid rounded-xl border border-slate-200 px-4 text-sm">
          {[
            ["Bank", o.bank.bankName],
            ["Account number", o.bank.accountNumber],
            ["Account name", o.bank.accountName],
            ["Amount", d.fee],
            ["Reference", d.ref],
          ].map(([a, b]) => (
            <div
              key={a}
              className="flex justify-between gap-3 border-b border-slate-100 py-2.5 last:border-0"
            >
              <dt className="text-slate-500">{a}</dt>
              <dd className="text-right font-bold">{b}</dd>
            </div>
          ))}
        </dl>
        <label className={cn(btn.ghost, "w-full cursor-pointer")}>
          {up ? "Uploading…" : receipt ? "✓ Receipt attached · Change" : "📎 Attach your receipt (optional)"}
          <input
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
          />
        </label>
        <button
          type="button"
          className={cn(btn.primary, "w-full")}
          disabled={pending || up}
          onClick={() => go(() => sentTransfer(o.reference, k, receipt))}
        >
          {pending ? "Sending…" : "I’ve made the transfer"}
        </button>
        <p className="text-center text-[13px] text-slate-500">
          {o.store} checks their bank and confirms. A receipt helps them find your payment, but only the money
          arriving counts.
        </p>
        <button type="button" className={cn(btn.ghost, "w-full")} onClick={() => setStage("pay")}>
          Back
        </button>
      </div>
    );
  } else {
    const transferNote = (
      <span className="mt-1.5 block rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[12.5px] leading-snug text-amber-900">
        Not covered by KobaCart payment protection. KobaCart can’t check this transfer or refund it. {o.store}{" "}
        confirms it.
      </span>
    );
    body = (
      <div className="grid gap-3">
        <div className="text-center">
          <small className="font-semibold text-slate-500">{o.store}</small>
          <h1 className="text-xl font-extrabold">Your delivery fee is ready</h1>
          <p className="text-slate-600">
            Hi {o.first}. Order <b>{o.reference}</b>
          </p>
        </div>
        <ul className="grid gap-2 border-b border-slate-100 pb-3">
          {o.items.map((i) => (
            <li key={`${i.name}${i.opts}`} className="flex items-center gap-3 text-sm">
              {i.img ? (
                // biome-ignore lint/performance/noImgElement: small remote thumbnail
                <img src={i.img} alt="" className="size-12 flex-none rounded-lg object-cover" />
              ) : null}
              <span className="flex-1">
                <b>{i.name}</b> {i.opts ? <small className="text-slate-500">({i.opts})</small> : null} · Qty{" "}
                {i.q}
              </span>
            </li>
          ))}
          <li className="flex justify-between text-sm">
            <span className="text-slate-500">Items</span>
            <b>
              {o.paid} <span className="text-emerald-700">Paid ✓</span>
            </b>
          </li>
        </ul>
        <dl className="grid rounded-xl border border-slate-200 px-4 text-sm">
          {[
            ["Delivery", d.option],
            ["To", d.to ?? "—"],
            ["Courier", d.courier ?? "—"],
            ["Delivery time", d.eta ?? "—"],
          ].map(([a, b]) => (
            <div
              key={a}
              className="flex justify-between gap-3 border-b border-slate-100 py-2.5 last:border-0"
            >
              <dt className="text-slate-500">{a}</dt>
              <dd className="text-right font-bold">{b}</dd>
            </div>
          ))}
        </dl>
        {d.note ? (
          <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-sm">
            “{d.note}” <small className="block text-slate-500">{o.store}</small>
          </p>
        ) : null}
        <div className="flex justify-between border-t border-slate-100 pt-3 text-lg font-bold">
          <span>Delivery fee</span>
          <span>{d.fee}</span>
        </div>
        {methods.length > 1 ? (
          <div className="grid gap-2" role="radiogroup" aria-label="How would you like to pay?">
            <b className="text-[15px]">How would you like to pay?</b>
            {methods.map((m) => (
              // biome-ignore lint/a11y/useSemanticElements: styled radio card
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={pick === m}
                onClick={() => setPick(m)}
                className={cn(
                  "flex gap-3 rounded-2xl border-[1.5px] p-3.5 text-left",
                  pick === m ? "border-emerald-500 bg-emerald-50/60" : "border-slate-200",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 size-5 flex-none rounded-full border-2",
                    pick === m ? "border-[6px] border-emerald-500" : "border-slate-300",
                  )}
                />
                <span className="grid gap-0.5 text-sm">
                  {m === "online" ? (
                    <>
                      <b className="text-[15px]">
                        Pay online{" "}
                        {o.own ? null : (
                          <span className="ml-1 rounded-md bg-emerald-100 px-1.5 py-0.5 text-[11px] text-emerald-800">
                            Recommended
                          </span>
                        )}
                      </b>
                      <span className="text-slate-600">
                        Card, bank transfer or USSD{o.own ? " with Paystack" : " with KobaCart Pay"}.
                      </span>
                      <span className="mt-1 w-max justify-self-start rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-800">
                        {o.protect && !o.own ? "🛡 Protected by KobaCart" : "✓ Payment confirmed by KobaCart"}
                      </span>
                    </>
                  ) : (
                    <>
                      <b className="text-[15px]">Transfer directly to {o.store}</b>
                      <span className="text-slate-600">Use the bank details and reference shown next.</span>
                      {transferNote}
                    </>
                  )}
                </span>
              </button>
            ))}
          </div>
        ) : methods[0] === "transfer" ? (
          transferNote
        ) : null}
        {methods.length ? (
          <button
            type="button"
            className={cn(btn.primary, "w-full")}
            disabled={pending}
            onClick={() => (pick === "transfer" ? setStage("bank") : go(() => payOnline(o.reference, k)))}
          >
            {pending
              ? "Opening Paystack…"
              : pick === "transfer"
                ? "Continue to bank details"
                : `Pay ${d.fee}`}
          </button>
        ) : (
          <p className="text-sm text-slate-600">Contact {o.store} to pay the delivery fee.</p>
        )}
        <button type="button" className={cn(btn.ghost, "w-full")} onClick={() => setStage("cancel")}>
          Cancel the order instead
        </button>
        <p className="text-center text-[13px] text-slate-500">
          Pay by {d.until}. If it isn’t paid by then, the order is cancelled and{" "}
          {sellerRefunds ? `${o.store} must refund your ${o.paid}` : `your ${o.paid} is refunded`}.
        </p>
      </div>
    );
  }

  return (
    <main className="grid min-h-dvh content-start justify-items-center gap-4 bg-slate-100 px-3 py-6 text-slate-900">
      <section className="w-full max-w-[520px] rounded-[20px] bg-white p-5 shadow-xl sm:p-6">
        {o.back && d.status === "SENT" ? (
          <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
            We haven’t received the payment yet. If you just paid, wait a moment and refresh.
          </p>
        ) : null}
        {body}
        {err ? (
          <p className="mt-3 text-sm font-semibold text-red-700" role="alert">
            {err}
          </p>
        ) : null}
      </section>
      <p className="text-xs text-slate-500">Secure page by KobaCart</p>
    </main>
  );
}
