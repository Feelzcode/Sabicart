import { NextResponse } from "next/server";
import { expireHolds } from "@/server/payments";

export const dynamic = "force-dynamic";

/** Daily safety sweep (vercel.json cron). Expired holds are also cleared whenever a store is used. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`)
    return NextResponse.json({ ok: false }, { status: 401 });
  await expireHolds();
  return NextResponse.json({ ok: true });
}
