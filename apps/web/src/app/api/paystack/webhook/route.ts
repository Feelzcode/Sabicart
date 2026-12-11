import { NextResponse } from "next/server";
import { env } from "@/env";
import { confirmPayment, validSignature } from "@/server/payments";

export const dynamic = "force-dynamic";

/** KobaCart Pay webhook: set https://<app>/api/paystack/webhook in KobaCart's Paystack dashboard. */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!validSignature(raw, req.headers.get("x-paystack-signature"), env().PAYSTACK_SECRET_KEY))
    return NextResponse.json({ ok: false }, { status: 401 });
  const evt = JSON.parse(raw) as {
    event?: string;
    data?: { reference?: string; transaction_reference?: string; transaction?: { reference?: string } };
  };
  if (evt.event === "charge.success" && evt.data?.reference) {
    const ref = evt.data.reference;
    // KC_ references are KobaCart's own sales (plans, slots, templates, domains); the rest are store orders.
    if (ref.startsWith("KC_")) await (await import("@/server/billing")).confirmCheckout(ref);
    else await confirmPayment(ref);
  }
  if (evt.event === "refund.processed" || evt.event === "refund.failed")
    await (await import("@/server/delivery")).onRefundEvent(
      evt.event,
      evt.data?.transaction_reference ?? evt.data?.transaction?.reference,
    );
  return NextResponse.json({ ok: true });
}
