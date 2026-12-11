import { NextResponse } from "next/server";
import { expireHolds } from "@/server/payments";

export const dynamic = "force-dynamic";

/** Daily job (vercel.json cron): clears expired holds and runs plan renewals. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`)
    return NextResponse.json({ ok: false }, { status: 401 });
  await expireHolds();
  // Plan renewals, reminders and the 7-day grace period run in the same daily job.
  let billing: unknown = null;
  try {
    billing = await (await import("@/server/billing")).runBilling();
  } catch (e) {
    billing = { error: String(e).slice(0, 200) };
  }
  // Photos sellers left before an import finished copying them.
  let photos: unknown = null;
  try {
    photos = await (await import("@/server/imports")).copyLeftoverPhotos(60_000);
  } catch (e) {
    photos = { error: String(e).slice(0, 200) };
  }
  return NextResponse.json({ ok: true, billing, photos });
}
