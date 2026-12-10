import "server-only";
import { type CountryCode, formatMoney } from "@sabicart/core";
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
  customer: { name: string; phone: string; email: string | null };
  items: { name: string; options: unknown; unitPrice: number; quantity: number }[];
  store: { name: string; country: string; whatsapp: string | null; supportEmail: string | null };
};

const opt = (o: unknown) => {
  if (!o || typeof o !== "object") return "";
  const v = Object.values(o as Record<string, string>).filter(Boolean);
  return v.length ? ` (${v.join(", ")})` : "";
};

function table(o: MailOrder) {
  const m = (n: number) => formatMoney(n, o.store.country as CountryCode);
  const rows = o.items
    .map(
      (i) =>
        `<tr><td style="padding:6px 0;font-size:14px">${i.quantity} × ${esc(i.name)}${esc(opt(i.options))}</td><td align="right" style="padding:6px 0;font-size:14px;white-space:nowrap">${m(i.unitPrice * i.quantity)}</td></tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #EEF0F2;border-bottom:1px solid #EEF0F2;margin:14px 0">${rows}
<tr><td style="padding:6px 0;color:#6B7280;font-size:14px">${esc(o.deliveryZoneName)}</td><td align="right" style="padding:6px 0;color:#6B7280;font-size:14px">${o.deliveryFee ? m(o.deliveryFee) : "Free"}</td></tr>
<tr><td style="padding:8px 0;font-weight:700;font-size:15px">Total</td><td align="right" style="padding:8px 0;font-weight:700;font-size:15px">${m(o.total)}</td></tr></table>`;
}

function itemsText(o: MailOrder) {
  const m = (n: number) => formatMoney(n, o.store.country as CountryCode);
  return [
    ...o.items.map((i) => `${i.quantity} x ${i.name}${opt(i.options)} — ${m(i.unitPrice * i.quantity)}`),
    `${o.deliveryZoneName}: ${o.deliveryFee ? m(o.deliveryFee) : "Free"}`,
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
      `${p(`Order <b>${o.reference}</b> from <b>${esc(o.store.name)}</b>.`)}${table(o)}${pay}${btn(track(o), "Track your order")}`,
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
      `${p(`<b>${esc(o.customer.name)}</b> · ${esc(o.customer.phone)}${o.customer.email ? ` · ${esc(o.customer.email)}` : ""}`)}${table(o)}${o.address ? p(`<b>Deliver to:</b> ${esc(o.address)}`) : ""}${o.note ? p(`<b>Note:</b> ${esc(o.note)}`) : ""}${p(o.paymentMethod === "BANK_TRANSFER" ? "The buyer is paying by bank transfer. Check your bank app for the money before you confirm the order." : "Contact the buyer to confirm the order and how they'll pay.")}${btn(dashUrl, "Open orders")}`,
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
      `${esc(o.store.name)} marked <b>${o.reference}</b> as delivered. Thank you for shopping with them.`,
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
      `${p(t[1])}${table(o)}${kind === "EXPIRED" || kind === "CANCELLED" ? "" : btn(track(o), "Track your order")}${o.store.whatsapp ? p(`Questions? WhatsApp ${esc(o.store.name)}: <a href="https://wa.me/${o.store.whatsapp.replace(/\D/g, "")}">${esc(o.store.whatsapp)}</a>`) : ""}`,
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
