import "server-only";
import { type CountryCode, formatMoney, lineDetail } from "@sabicart/core";
import { hmac } from "@/server/crypto";
import { layout, sendEmail } from "@/server/email";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export type MailOrder = {
  id: string;
  reference: string;
  total: number;
  subtotal: number;
  deliveryFee: number;
  deliveryZoneName: string;
  address: string | null;
  note: string | null;
  paymentMethod: string;
  deliveryMethod?: string;
  deliveryDue?: number | null;
  deliveryCourier?: string | null;
  deliveryEta?: string | null;
  deliveryNote?: string | null;
  deliveryRef?: string | null;
  deliveryDueAt?: Date | null;
  refundAmount?: number | null;
  customer: { name: string; phone: string; email: string | null };
  items: { name: string; options: unknown; config?: unknown; unitPrice: number; quantity: number }[];
  store: { name: string; country: string; whatsapp: string | null; supportEmail: string | null };
};

/** What the delivery line says when there's no fee to show. */
const feeWord = (o: MailOrder, m: (n: number) => string) =>
  o.deliveryFee
    ? m(o.deliveryFee)
    : o.deliveryMethod === "QUOTE"
      ? "Fee sent after order"
      : o.deliveryMethod === "RIDER"
        ? "Paid to the rider"
        : "Free";

/** Choices, extras and answers from the order line's snapshot. */
const detail = (i: MailOrder["items"][number], m: (n: number) => string) =>
  lineDetail(i.options, i.config, m);

function table(o: MailOrder) {
  const m = (n: number) => formatMoney(n, o.store.country as CountryCode);
  const rows = o.items
    .map((i) => {
      const d = detail(i, m);
      return `<tr><td style="padding:6px 0;font-size:14px">${i.quantity} × ${esc(i.name)}${d.picks ? ` (${esc(d.picks)})` : ""}${d.answers.map((a) => `<div style="font-size:13px;color:#4B5563;margin-top:2px">${esc(a.label)}: ${esc(a.answer)}</div>`).join("")}</td><td align="right" style="padding:6px 0;font-size:14px;white-space:nowrap;vertical-align:top">${m(i.unitPrice * i.quantity)}</td></tr>`;
    })
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #EEF0F2;border-bottom:1px solid #EEF0F2;margin:14px 0">${rows}
<tr><td style="padding:6px 0;color:#6B7280;font-size:14px">${esc(o.deliveryZoneName)}</td><td align="right" style="padding:6px 0;color:#6B7280;font-size:14px">${feeWord(o, m)}</td></tr>
<tr><td style="padding:8px 0;font-weight:700;font-size:15px">Total</td><td align="right" style="padding:8px 0;font-weight:700;font-size:15px">${m(o.total)}</td></tr></table>`;
}

function itemsText(o: MailOrder) {
  const m = (n: number) => formatMoney(n, o.store.country as CountryCode);
  return [
    ...o.items.map((i) => {
      const d = detail(i, m);
      return [
        `${i.quantity} x ${i.name}${d.picks ? ` (${d.picks})` : ""} — ${m(i.unitPrice * i.quantity)}`,
        ...d.answers.map((a) => `   ${a.label}: ${a.answer}`),
      ].join("\n");
    }),
    `${o.deliveryZoneName}: ${feeWord(o, m)}`,
    `Total: ${m(o.total)}`,
  ].join("\n");
}

const track = (o: MailOrder) =>
  `${(process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "")}/track/${o.id}?k=${hmac(`order:${o.id}`).slice(0, 32)}`;

const p = (s: string) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.55">${s}</p>`;
const btn = (href: string, label: string) =>
  `<p style="margin:18px 0 4px"><a href="${href}" style="display:inline-block;background:#10B981;color:#fff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:10px">${esc(label)}</a></p>`;

/** To the buyer, right after checkout. */
export async function emailBuyerOrderPlaced(
  o: MailOrder,
  bank: { bankName: string; accountNumber: string; accountName: string } | null,
) {
  if (!o.customer.email) return;
  const m = (n: number) => formatMoney(n, o.store.country as CountryCode);
  const first = o.customer.name.split(" ")[0] ?? o.customer.name;
  const pay = bank
    ? `${p(`<b>To complete your order, transfer ${m(o.total)} to ${esc(o.store.name)}:</b>`)}<table role="presentation" cellpadding="0" cellspacing="0" style="background:#F8FAFC;border-radius:10px;padding:12px 16px;font-size:14px;line-height:1.8;width:100%"><tr><td>Bank: <b>${esc(bank.bankName)}</b><br>Account number: <b>${esc(bank.accountNumber)}</b><br>Account name: <b>${esc(bank.accountName)}</b><br>Transfer note: <b>${o.reference}</b></td></tr></table>${p("<br>Then reply to this email or send the receipt to the seller. Your order is confirmed once they receive the money.")}`
    : p(`${esc(o.store.name)} will contact you to confirm your order and how to pay.`);
  await sendEmail({
    to: o.customer.email,
    subject: `Your order ${o.reference} from ${o.store.name}`,
    text: `Hi ${first}, thanks for your order ${o.reference} from ${o.store.name}.\n\n${itemsText(o)}\n\n${bank ? `Transfer ${m(o.total)} to ${bank.bankName} ${bank.accountNumber} (${bank.accountName}). Use ${o.reference} as the transfer note.` : `${o.store.name} will contact you to confirm your order and how to pay.`}`,
    html: layout(
      `Thanks for your order, ${first}`,
      `${p(`Order <b>${o.reference}</b> from <b>${esc(o.store.name)}</b>.`)}${table(o)}${o.deliveryMethod === "QUOTE" ? p(`<b>Delivery fee:</b> ${esc(o.store.name)} will email you the delivery fee with a payment link. You can pay it, or cancel the order for a refund.`) : o.deliveryMethod === "RIDER" ? p("<b>Delivery:</b> you pay the rider when your order arrives.") : ""}${pay}${btn(track(o), "Track your order")}`,
    ),
  });
}

/** To the seller, for every new order. */
export async function emailSellerNewOrder(to: string, o: MailOrder, dashUrl: string) {
  await sendEmail({
    to,
    subject: `New order ${o.reference} · ${formatMoney(o.total, o.store.country as CountryCode)}`,
    text: `New order ${o.reference} from ${o.customer.name} (${o.customer.phone}).\n\n${itemsText(o)}\n\n${o.address ? `Address: ${o.address}\n` : ""}${o.note ? `Note: ${o.note}\n` : ""}${o.paymentMethod === "BANK_TRANSFER" ? "Payment: bank transfer. Check your bank app before you confirm.\n" : "Payment: confirm with the buyer.\n"}\nOpen your orders: ${dashUrl}`,
    html: layout(
      `New order ${o.reference}`,
      `${p(`<b>${esc(o.customer.name)}</b> · ${esc(o.customer.phone)}${o.customer.email ? ` · ${esc(o.customer.email)}` : ""}`)}${table(o)}${o.address ? p(`<b>Deliver to:</b> ${esc(o.address)}`) : ""}${o.note ? p(`<b>Note:</b> ${esc(o.note)}`) : ""}${p(o.paymentMethod === "BANK_TRANSFER" ? "The buyer is paying by bank transfer. Check your bank app for the money before you confirm the order." : o.paymentMethod === "PAYSTACK" ? "Paid online. Confirmed by Paystack." : "Contact the buyer to confirm the order and how they'll pay.")}${o.deliveryMethod === "QUOTE" ? p("<b>Delivery fee:</b> the buyer chose an option where you send the fee after the order. Open the order and tap <b>Send delivery fee</b>.") : ""}${btn(dashUrl, "Open orders")}`,
    ),
  });
}

/** To the seller when a buyer says they've paid by transfer. */
export async function emailSellerBuyerPaid(
  to: string,
  o: MailOrder,
  dashUrl: string,
  receipt: string | null,
) {
  const m = formatMoney(o.total, o.store.country as CountryCode);
  await sendEmail({
    to,
    subject: `${o.customer.name} says they've paid for ${o.reference}`,
    text: `${o.customer.name} says they've transferred ${m} for order ${o.reference}. Check your bank app, then confirm the payment: ${dashUrl}`,
    html: layout(
      `Check for ${m} in your bank app`,
      `${p(`<b>${esc(o.customer.name)}</b> says they've transferred <b>${m}</b> for order <b>${o.reference}</b>${receipt ? " and uploaded a receipt" : ""}.`)}${p("A screenshot alone isn't proof of payment. Confirm the order once the money shows in your bank app.")}${btn(dashUrl, "Review the order")}`,
    ),
  });
}

/** To the buyer when the order moves along. */
export async function emailBuyerUpdate(
  o: MailOrder,
  kind: "PAID" | "SHIPPED" | "DELIVERED" | "CANCELLED" | "EXPIRED",
  ship?: { line: string } | null,
) {
  if (!o.customer.email) return;
  const first = o.customer.name.split(" ")[0] ?? o.customer.name;
  const T: Record<typeof kind, [string, string]> = {
    PAID: [
      `${o.store.name} confirmed your payment`,
      `Your payment for <b>${o.reference}</b> has been received. ${esc(o.store.name)} is getting your order ready.`,
    ],
    SHIPPED: [
      `Your order ${o.reference} is on the way`,
      `Good news, ${esc(first)}: <b>${o.reference}</b> has left ${esc(o.store.name)}.${ship ? `<br><br><b>${esc(ship.line)}</b>` : ""}`,
    ],
    DELIVERED: [
      `Your order ${o.reference} was delivered`,
      `${esc(o.store.name)} marked <b>${o.reference}</b> as delivered. Thank you for shopping with them.<br><br>How was it? You can leave a review, or report a problem within a few days, from your order page.`,
    ],
    CANCELLED: [
      `Your order ${o.reference} was cancelled`,
      `${esc(o.store.name)} cancelled order <b>${o.reference}</b>. If you already paid, contact them about a refund.`,
    ],
    EXPIRED: [
      `Your order ${o.reference} was cancelled`,
      `We didn't hear that you'd paid for order <b>${o.reference}</b> from ${esc(o.store.name)} within 24 hours, so it was cancelled and the items went back on sale. If you did pay, contact ${esc(o.store.name)} with your receipt.`,
    ],
  };
  const t = T[kind];
  await sendEmail({
    to: o.customer.email,
    subject: t[0],
    text: `${t[1].replace(/<[^>]+>/g, "")}\n\n${itemsText(o)}`,
    html: layout(
      t[0],
      `${p(t[1])}${table(o)}${kind === "EXPIRED" || kind === "CANCELLED" ? "" : btn(track(o), kind === "DELIVERED" ? "Review or report a problem" : "Track your order")}${o.store.whatsapp ? p(`Questions? WhatsApp ${esc(o.store.name)}: <a href="https://wa.me/${o.store.whatsapp.replace(/\D/g, "")}">${esc(o.store.whatsapp)}</a>`) : ""}`,
    ),
  });
}

/** To the seller when an unpaid transfer order is cancelled automatically. */
export async function emailSellerAutoCancelled(to: string, o: MailOrder) {
  await sendEmail({
    to,
    subject: `${o.reference} was cancelled: not paid within 24 hours`,
    text: `Order ${o.reference} from ${o.customer.name} wasn't paid within 24 hours, so KobaCart cancelled it and put the items back in stock. If the money does arrive, contact the buyer at ${o.customer.phone}.`,
    html: layout(
      `${o.reference} was cancelled`,
      `${p(`<b>${esc(o.customer.name)}</b> didn't pay for order <b>${o.reference}</b> within 24 hours, so we cancelled it and put the items back in stock.`)}${p(`If the money does arrive later, contact them on ${esc(o.customer.phone)}.`)}`,
    ),
  });
}

/** To the seller (and KobaCart) when a buyer reports a problem from the tracking page. */
export async function emailProblemReport(to: string, o: MailOrder, reason: string, details: string) {
  await sendEmail({
    to,
    subject: `Problem reported on ${o.reference}: ${reason}`,
    text: `${o.customer.name} (${o.customer.phone}, ${o.customer.email ?? ""}) reported a problem with order ${o.reference} from ${o.store.name}.\n\nReason: ${reason}\n${details ? `Details: ${details}\n` : ""}`,
    html: layout(
      `Problem reported on ${o.reference}`,
      `${p(`<b>${esc(o.customer.name)}</b> · ${esc(o.customer.phone)}${o.customer.email ? ` · ${esc(o.customer.email)}` : ""}`)}${p(`<b>Reason:</b> ${esc(reason)}`)}${details ? p(`<b>Details:</b> ${esc(details)}`) : ""}${table(o)}${p("Please contact the buyer to sort this out.")}`,
    ),
  });
}

/** To the seller when the buyer confirms they got the order. */
export async function emailSellerReceived(to: string, o: MailOrder) {
  await sendEmail({
    to,
    subject: `${o.customer.name} got order ${o.reference}`,
    text: `${o.customer.name} confirmed they received order ${o.reference}. It's now marked delivered.`,
    html: layout(
      `${o.reference} was received`,
      p(
        `<b>${esc(o.customer.name)}</b> confirmed they received order <b>${o.reference}</b>. It's now marked delivered.`,
      ),
    ),
  });
}

const money = (o: MailOrder, n: number) => formatMoney(n, o.store.country as CountryCode);
const when = (d: Date | null | undefined) =>
  d
    ? d.toLocaleString("en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
        timeZone: "Africa/Lagos",
      })
    : "";

/** To the buyer: the seller sent the delivery fee (with the payment link), or it's been paid. */
export async function emailBuyerDeliveryFee(o: MailOrder, kind: "SENT" | "PAID", link?: string) {
  if (!o.customer.email) return;
  const first = o.customer.name.split(" ")[0] ?? o.customer.name;
  const fee = money(o, o.deliveryDue ?? 0);
  const details = `<table role="presentation" cellpadding="0" cellspacing="0" style="background:#F8FAFC;border-radius:10px;padding:12px 16px;font-size:14px;line-height:1.8;width:100%"><tr><td>Delivery fee: <b>${fee}</b><br>Courier: <b>${esc(o.deliveryCourier ?? "")}</b><br>Delivery time: <b>${esc(o.deliveryEta ?? "")}</b><br>Reference: <b>${esc(o.deliveryRef ?? "")}</b>${o.deliveryNote ? `<br>Note from ${esc(o.store.name)}: ${esc(o.deliveryNote)}` : ""}</td></tr></table>`;
  if (kind === "SENT")
    await sendEmail({
      to: o.customer.email,
      subject: `Your delivery fee for ${o.reference} is ${fee}`,
      text: `Hi ${first}, ${o.store.name} has sent the delivery fee for order ${o.reference}: ${fee} with ${o.deliveryCourier ?? ""} (${o.deliveryEta ?? ""}). Reference ${o.deliveryRef ?? ""}.\n\nPay it here, or cancel the order for a refund of what you paid: ${link}\n\nPlease pay by ${when(o.deliveryDueAt)}. If it isn't paid by then, the order is cancelled and refunded.`,
      html: layout(
        "Your delivery fee is ready",
        `${p(`Hi ${esc(first)}, <b>${esc(o.store.name)}</b> has sent the delivery fee for order <b>${o.reference}</b>.`)}${details}${link ? btn(link, `Pay ${fee} or cancel`) : ""}${p(`<br>Please pay by <b>${when(o.deliveryDueAt)}</b>. If it isn't paid by then, the order is cancelled and the money you paid is refunded.`)}`,
      ),
    });
  else
    await sendEmail({
      to: o.customer.email,
      subject: `Delivery fee paid for ${o.reference}`,
      text: `Thanks ${first}. Your delivery fee of ${fee} for order ${o.reference} is confirmed. ${o.store.name} will send your order with ${o.deliveryCourier ?? "their courier"}.`,
      html: layout(
        "Delivery fee paid",
        `${p(`Thanks ${esc(first)}. Your delivery fee of <b>${fee}</b> for order <b>${o.reference}</b> is confirmed. ${esc(o.store.name)} will send your order with ${esc(o.deliveryCourier ?? "their courier")}.`)}${btn(track(o), "Track your order")}`,
      ),
    });
}

/** To the buyer about a refund after a cancelled order. */
export async function emailBuyerRefund(o: MailOrder, status: string, expired: boolean) {
  if (!o.customer.email) return;
  const amt = money(o, o.refundAmount ?? o.total);
  const why = expired
    ? `The delivery fee for order <b>${o.reference}</b> wasn't paid within 48 hours, so the order was cancelled.`
    : `Order <b>${o.reference}</b> from ${esc(o.store.name)} is cancelled.`;
  const T: Record<string, [string, string]> = {
    PROCESSING: [
      `Refund started for ${o.reference}`,
      `${why} Your refund of <b>${amt}</b> is processing. We'll email you when it's been sent back to your card or account.`,
    ],
    FAILED: [
      `Refund started for ${o.reference}`,
      `${why} Your refund of <b>${amt}</b> is being handled by the KobaCart team. We'll email you when it's been sent.`,
    ],
    REFUNDED: [
      `Refunded: ${o.reference}`,
      `Your refund of <b>${amt}</b> for order <b>${o.reference}</b> has been sent. Depending on your bank, it can take a few working days to show.`,
    ],
    SELLER_TO_REFUND: [
      `Order ${o.reference} cancelled`,
      `${why} You paid ${esc(o.store.name)} by direct transfer, so <b>${esc(o.store.name)} sends your ${amt} back</b>. KobaCart can't send this refund. We'll ask you to confirm when they say it's done.`,
    ],
    SELLER_SENT: [
      `Did you get your refund for ${o.reference}?`,
      `${esc(o.store.name)} says they've sent back your <b>${amt}</b>. Please confirm whether it arrived.`,
    ],
  };
  const t = T[status];
  if (!t) return;
  const ask = status === "SELLER_SENT" || status === "SELLER_TO_REFUND";
  await sendEmail({
    to: o.customer.email,
    subject: t[0],
    text: t[1].replace(/<[^>]+>/g, ""),
    html: layout(
      t[0],
      `${p(t[1])}${ask ? btn(track(o).replace("/track/", "/pay/").replace(o.id, encodeURIComponent(o.reference)), status === "SELLER_SENT" ? "Confirm your refund" : "See your order") : ""}`,
    ),
  });
}

/** To the seller about the delivery fee or a refund. */
export async function emailSellerDeliveryUpdate(
  to: string,
  o: MailOrder,
  kind: "PAID" | "CHECKING" | "CANCELLED" | "EXPIRED" | "DISPUTED" | "REFUND_OK",
  refund: string | null,
) {
  const dash = `${(process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "")}/dashboard/orders`;
  const fee = money(o, o.deliveryDue ?? 0);
  const amt = money(o, o.refundAmount ?? o.total);
  const sellerRefund = refund === "SELLER_TO_REFUND";
  const T: Record<typeof kind, [string, string]> = {
    PAID: [
      `Delivery fee paid for ${o.reference}`,
      `${esc(o.customer.name)} paid the <b>${fee}</b> delivery fee for order <b>${o.reference}</b>. You can send the order now.`,
    ],
    CHECKING: [
      `${o.customer.name} says they transferred the delivery fee`,
      `${esc(o.customer.name)} says they transferred <b>${fee}</b> with reference <b>${esc(o.deliveryRef ?? "")}</b> for order <b>${o.reference}</b>. Check your bank app before you confirm. A screenshot alone isn't proof.`,
    ],
    CANCELLED: [
      `${o.reference} cancelled by the buyer`,
      `${esc(o.customer.name)} cancelled order <b>${o.reference}</b> instead of paying the delivery fee. The items are back in stock. ${sellerRefund ? `They paid you by direct transfer, so <b>please send back ${amt}</b> and tap "I've refunded" on the order.` : `KobaCart is refunding ${amt} to the buyer through Paystack.`}`,
    ],
    EXPIRED: [
      `${o.reference} cancelled: delivery fee not paid`,
      `The delivery fee for order <b>${o.reference}</b> wasn't paid within 48 hours, so the order was cancelled and the items are back in stock. ${sellerRefund ? `${esc(o.customer.name)} paid you by direct transfer, so <b>please send back ${amt}</b> and tap "I've refunded" on the order.` : `KobaCart is refunding ${amt} to the buyer through Paystack.`}`,
    ],
    DISPUTED: [
      `Refund dispute on ${o.reference}`,
      `${esc(o.customer.name)} says the ${amt} refund for order <b>${o.reference}</b> hasn't arrived. KobaCart support will contact you. Please have your transfer receipt ready.`,
    ],
    REFUND_OK: [
      `${o.customer.name} confirmed the refund`,
      `${esc(o.customer.name)} confirmed they got the ${amt} refund for order <b>${o.reference}</b>. Nothing else to do.`,
    ],
  };
  const t = T[kind];
  await sendEmail({
    to,
    subject: t[0],
    text: `${t[1].replace(/<[^>]+>/g, "")}\n\n${dash}`,
    html: layout(t[0], `${p(t[1])}${btn(dash, "Open orders")}`),
  });
}

/** Trust & Safety: one plain update about a buyer's report (case) to the buyer or the seller. */
export async function emailCaseUpdate(
  to: string,
  o: MailOrder,
  subject: string,
  lines: string[],
  link: string,
  label: string,
) {
  await sendEmail({
    to,
    subject,
    text: `${lines.join("\n\n").replace(/<[^>]+>/g, "")}\n\n${link}`,
    html: layout(
      subject,
      `${p(`Order <b>${esc(o.reference)}</b> · ${esc(o.store.name)}`)}${lines.map((l) => p(l)).join("")}${btn(link, label)}`,
    ),
  });
}
