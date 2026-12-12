import { type CountryCode, formatMoney, lineDetail } from "@sabicart/core";
import { cn } from "@sabicart/ui";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { storeUrl } from "@/lib/store-url";
import { canReport } from "@/server/cases";
import { canView, trackedOrder } from "@/server/orders/track";
import { imageUrl } from "@/server/storage";
import { BuyerActions, CopyBtn, UnlockForm } from "../ui";

export const metadata: Metadata = { title: "Track your order", robots: { index: false } };
export const dynamic = "force-dynamic";

const when = (d: Date | null) =>
  d
    ? d.toLocaleString("en-NG", {
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
        timeZone: "Africa/Lagos",
      })
    : "";

export default async function TrackOrder({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ k?: string }>;
}) {
  const { id } = await params;
  const { k } = await searchParams;
  const o = await trackedOrder(id);
  if (!o) notFound();
  const money = (v: number) => formatMoney(v, o.store.country as CountryCode);
  const home = storeUrl(o.store.slug);
  const head = (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-5 py-3">
        <a href={home} className="flex items-center gap-2.5 font-extrabold">
          {o.store.logoUrl ? (
            // biome-ignore lint/performance/noImgElement: store logo
            <img src={imageUrl(o.store.logoUrl, 80)} alt="" className="size-8 rounded-full object-cover" />
          ) : (
            <span className="grid size-8 place-items-center rounded-full bg-navy text-xs font-bold text-white">
              {o.store.name.slice(0, 2).toUpperCase()}
            </span>
          )}
          {o.store.name}
        </a>
        <a href="/track" className="text-sm font-semibold text-muted">
          Track another order
        </a>
      </div>
    </header>
  );

  if (!canView(o, k, undefined)) {
    const tail = o.customer.phone.replace(/\D/g, "").slice(-2);
    return (
      <div className="min-h-dvh bg-sub">
        {head}
        <main className="mx-auto max-w-md p-5">
          <section className="rounded-card border border-line bg-surface p-6 text-center">
            <span className="text-3xl" aria-hidden>
              🔒
            </span>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight">Track order {o.reference}</h1>
            <p className="mt-1 text-sm text-muted">
              To keep your order private, enter the last 4 digits of the phone number you used at checkout
              (ending ••{tail}).
            </p>
            <UnlockForm id={o.id} />
          </section>
        </main>
      </div>
    );
  }

  const pickup = o.deliveryZoneName === "Pickup" || o.shipment?.method === "PICKUP";
  const s = o.status;
  const cancelled = s === "CANCELLED" || s === "REFUNDED";
  const paid = Boolean(o.paidAt) && !cancelled;
  const shipped = ["SHIPPED", "DELIVERED"].includes(s);
  const done = s === "DELIVERED";
  const pill: [string, string] = cancelled
    ? ["Cancelled", "bg-red-50 text-red-700"]
    : done
      ? ["Delivered", "bg-slate-100 text-slate-700"]
      : shipped
        ? [pickup ? "Ready for pickup" : "On the way", "bg-blue-100 text-blue-800"]
        : paid
          ? ["Paid · packing", "bg-emerald-100 text-emerald-800"]
          : ["Waiting for payment", "bg-amber-100 text-amber-900"];
  const sh = o.shipment;
  const shipDetail = sh ? (
    <div className="mt-2 grid gap-1 rounded-xl bg-sub p-3 text-sm">
      {sh.method === "RIDER" ? (
        <>
          <span>Dispatch rider{sh.carrier ? `: ${sh.carrier}` : ""}</span>
          {sh.contact ? (
            <a className="font-bold text-emerald-deep" href={`tel:${sh.contact.replace(/\s/g, "")}`}>
              Call rider · {sh.contact}
            </a>
          ) : null}
        </>
      ) : sh.method === "WAYBILL" ? (
        <>
          <span>{sh.carrier || "Waybill"}</span>
          {sh.contact ? (
            <span>
              Waybill number <b>{sh.contact}</b>
              <CopyBtn text={sh.contact} label="Copy" />
            </span>
          ) : null}
        </>
      ) : (
        <span>Ready to collect{o.store.address ? ` at ${o.store.address}` : ""}.</span>
      )}
      {sh.tracking ? <span className="text-muted">Estimated arrival: {sh.tracking}</span> : null}
    </div>
  ) : null;

  const steps: { t: string; d: string; state: "done" | "now" | "todo"; extra?: React.ReactNode }[] = [
    { t: "Order placed", d: when(o.createdAt), state: "done" },
    {
      t: paid ? "Payment confirmed" : "Payment",
      d: paid
        ? when(o.paidAt)
        : o.paymentMethod === "BANK_TRANSFER"
          ? `Transfer ${money(o.total)} using the details in your email, with ${o.reference} as the note.`
          : o.paymentMethod === "PAYSTACK"
            ? "Waiting for Paystack to confirm your payment."
            : `${o.store.name} will contact you about payment.`,
      state: paid ? "done" : cancelled ? "todo" : "now",
    },
    {
      t: pickup ? "Ready for pickup" : "Shipped",
      d: shipped ? when(o.shippedAt) : paid ? `${o.store.name} is getting your order ready.` : "",
      state: shipped ? (done ? "done" : "now") : paid ? "now" : "todo",
      extra: shipped && !done ? shipDetail : null,
    },
    { t: pickup ? "Picked up" : "Delivered", d: when(o.deliveredAt), state: done ? "done" : "todo" },
  ];
  const method =
    o.paymentMethod === "PAYSTACK"
      ? "Paid online with Paystack"
      : o.paymentMethod === "BANK_TRANSFER"
        ? "Bank transfer"
        : "Arranged with the seller";
  const wa = o.store.whatsapp
    ? `https://wa.me/${o.store.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(`Hello ${o.store.name}, about my order ${o.reference}.`)}`
    : null;

  return (
    <div className="min-h-dvh bg-sub">
      {head}
      <main className="mx-auto grid max-w-5xl gap-4 p-4 sm:p-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="grid content-start gap-4 rounded-card border border-line bg-surface p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">Order {o.reference}</h1>
              <span className="text-sm text-muted">Placed {when(o.createdAt)}</span>
            </div>
            <span className={cn("rounded-lg px-2.5 py-1 text-xs font-bold", pill[1])}>{pill[0]}</span>
          </div>
          {cancelled ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900">
              <b>This order was cancelled.</b>{" "}
              {o.note?.startsWith("Cancelled automatically")
                ? "Payment wasn't received within 24 hours."
                : `If you already paid, contact ${o.store.name} about a refund.`}
            </div>
          ) : null}
          <ol className="grid gap-0">
            {steps.map((st, i) => (
              <li key={st.t} className="relative grid grid-cols-[28px_1fr] gap-3 pb-5 last:pb-0">
                {i < steps.length - 1 ? (
                  <span
                    className={cn(
                      "absolute top-6 bottom-0 left-[13px] w-0.5",
                      st.state === "done" ? "bg-emerald" : "bg-line",
                    )}
                  />
                ) : null}
                <span
                  className={cn(
                    "relative z-[1] mt-0.5 grid size-7 place-items-center rounded-full border-2 text-xs font-bold",
                    st.state === "done"
                      ? "border-emerald bg-emerald text-white"
                      : st.state === "now"
                        ? "border-emerald bg-white text-emerald"
                        : "border-line bg-white text-muted",
                  )}
                >
                  {st.state === "done" ? "✓" : i + 1}
                </span>
                <div>
                  <b className={cn("block", st.state === "todo" && "text-muted")}>
                    {st.t}{" "}
                    {st.state === "now" ? (
                      <em className="ml-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[11px] font-bold not-italic text-emerald-800">
                        Now
                      </em>
                    ) : null}
                  </b>
                  {st.d ? <small className="text-[13.5px] text-muted">{st.d}</small> : null}
                  {st.extra}
                </div>
              </li>
            ))}
          </ol>
          {!cancelled ? (
            <BuyerActions
              id={o.id}
              k={k ?? ""}
              status={s}
              pickup={pickup}
              store={o.store.name}
              report={Boolean(o.case)}
              canReport={await canReport(o)}
              review={o.status !== "DELIVERED" ? null : o.review ? "done" : "new"}
            />
          ) : null}
        </section>

        <aside className="grid content-start gap-4">
          <section className="grid gap-3 rounded-card border border-line bg-surface p-5">
            <h2 className="font-extrabold">Order summary</h2>
            <ul className="grid gap-2">
              {o.items.map((it) => (
                <li key={it.id} className="flex items-center gap-3">
                  {it.imageUrl ? (
                    // biome-ignore lint/performance/noImgElement: thumbnail
                    <img
                      src={imageUrl(it.imageUrl, 160)}
                      alt=""
                      className="size-12 flex-none rounded-lg bg-sub object-cover"
                    />
                  ) : (
                    <span className="size-12 flex-none rounded-lg bg-sub" />
                  )}
                  <span className="min-w-0 flex-1 text-sm">
                    <b className="block truncate">{it.name}</b>
                    <small className="text-muted">
                      {lineDetail(it.options, it.config, money).picks}
                      {lineDetail(it.options, it.config).picks ? " · " : ""}Qty {it.quantity}
                    </small>
                    {lineDetail(it.options, it.config).answers.map((a) => (
                      <small key={a.label} className="block whitespace-pre-wrap text-muted">
                        {a.label}: {a.answer}
                      </small>
                    ))}
                  </span>
                  <b className="text-sm">{money(it.unitPrice * it.quantity)}</b>
                </li>
              ))}
            </ul>
            <dl className="grid gap-1 border-t border-line pt-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Subtotal</dt>
                <dd>{money(o.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">{pickup ? "Store pickup" : `Delivery · ${o.deliveryZoneName}`}</dt>
                <dd>{o.deliveryFee ? money(o.deliveryFee) : "Free"}</dd>
              </div>
              <div className="flex justify-between border-t border-line pt-2 text-base font-extrabold">
                <dt>{paid ? "Total paid" : "Total"}</dt>
                <dd>{money(o.total)}</dd>
              </div>
              <small className="text-muted">{method}</small>
            </dl>
            <div className="rounded-xl bg-sub p-3 text-sm">
              <small className="block text-muted">{pickup ? "Pickup by" : "Delivering to"}</small>
              <b>{o.customer.name}</b>
              <span className="block">{pickup ? (o.store.address ?? "Store pickup") : o.address}</span>
            </div>
            {wa ? (
              <a
                href={wa}
                target="_blank"
                rel="noopener"
                className="flex h-11 items-center justify-center rounded-button border border-line font-bold"
              >
                Chat {o.store.name} on WhatsApp
              </a>
            ) : o.store.supportEmail ? (
              <a
                href={`mailto:${o.store.supportEmail}?subject=${encodeURIComponent(`Order ${o.reference}`)}`}
                className="flex h-11 items-center justify-center rounded-button border border-line font-bold"
              >
                Email {o.store.name}
              </a>
            ) : null}
          </section>
          {o.store.products.length ? (
            <section className="rounded-card border border-line bg-surface p-5">
              <h2 className="mb-3 font-extrabold">Shop again</h2>
              <div className="grid grid-cols-2 gap-3">
                {o.store.products.map((p) => (
                  <a key={p.id} href={`${home}/p/${p.slug}`} className="grid gap-1 text-sm">
                    {/* biome-ignore lint/performance/noImgElement: thumbnail */}
                    <img
                      src={imageUrl(p.images[0]?.url ?? "", 300)}
                      alt=""
                      className="aspect-[4/5] w-full rounded-lg bg-sub object-cover"
                    />
                    <span className="truncate">{p.name}</span>
                    <b>{money(p.price)}</b>
                  </a>
                ))}
              </div>
            </section>
          ) : null}
        </aside>
      </main>
      <p className="pb-8 text-center text-xs text-muted">
        <a href="/legal#buyers">Buyer protection</a> · <a href="/legal">Privacy &amp; terms</a>
      </p>
    </div>
  );
}
