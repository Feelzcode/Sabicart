import { NextResponse } from "next/server";
import { env } from "@/env";
import { confirmPayment, validSignature } from "@/server/payments";

export const dynamic = "force-dynamic";

/** SabiCart Pay webhook: set https://<app>/api/paystack/webhook in SabiCart's Paystack dashboard. */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!validSignature(raw, req.headers.get("x-paystack-signature"), env().PAYSTACK_SECRET_KEY))
    return NextResponse.json({ ok: false }, { status: 401 });
  const evt = JSON.parse(raw) as { event?: string; data?: { reference?: string } };
  if (evt.event === "charge.success" && evt.data?.reference) await confirmPayment(evt.data.reference);
  return NextResponse.json({ ok: true });
}
