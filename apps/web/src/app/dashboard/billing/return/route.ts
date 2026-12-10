import { NextResponse } from "next/server";
import { confirmCheckout } from "@/server/billing";

export const dynamic = "force-dynamic";

/** Paystack sends the seller back here after paying. We ask Paystack ourselves before unlocking anything. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const ref = url.searchParams.get("reference") ?? url.searchParams.get("trxref") ?? "";
  const r = ref.startsWith("KC_") ? await confirmCheckout(ref) : "unknown";
  return NextResponse.redirect(new URL(`/dashboard/billing?paid=${r === "paid" ? "1" : "0"}`, url));
}
