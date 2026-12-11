import { NextResponse } from "next/server";
import { getDb } from "@/server/db";
import { confirmPayment, secretFor, validSignature } from "@/server/payments";

export const dynamic = "force-dynamic";

/** Webhook for a Pro seller's own Paystack account: https://<app>/api/paystack/webhook/<store id>. */
export async function POST(req: Request, ctx: { params: Promise<{ store: string }> }) {
  const { store } = await ctx.params;
  const ps = await getDb().paymentSettings.findUnique({ where: { storeId: store } });
  const raw = await req.text();
  if (
    !ps ||
    ps.mode !== "OWN_PAYSTACK" ||
    !validSignature(raw, req.headers.get("x-paystack-signature"), secretFor(ps))
  )
    return NextResponse.json({ ok: false }, { status: 401 });
  const evt = JSON.parse(raw) as {
    event?: string;
    data?: { reference?: string; transaction_reference?: string; transaction?: { reference?: string } };
  };
  if (evt.event === "charge.success" && evt.data?.reference) await confirmPayment(evt.data.reference);
  if (evt.event === "refund.processed" || evt.event === "refund.failed")
    await (await import("@/server/delivery")).onRefundEvent(
      evt.event,
      evt.data?.transaction_reference ?? evt.data?.transaction?.reference,
    );
  return NextResponse.json({ ok: true });
}
