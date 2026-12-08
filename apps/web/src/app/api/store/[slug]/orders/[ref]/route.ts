import { NextResponse } from "next/server";
import { z } from "zod";
import { buyerSaysPaid, checkOnlinePayment, receiptTicket } from "@/server/orders/buyer";
import { OrderError } from "@/server/orders/core";

export const dynamic = "force-dynamic";

const Body = z.object({
  token: z.string().length(32),
  action: z.enum(["ticket", "paid", "verify"]),
  receiptUrl: z.string().url().max(500).nullable().optional(),
});

/** POST /api/store/<slug>/orders/<reference>: receipt upload ticket, or "I've paid". */
export async function POST(req: Request, ctx: { params: Promise<{ slug: string; ref: string }> }) {
  const { slug, ref } = await ctx.params;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const { token, action, receiptUrl } = parsed.data;
  try {
    if (action === "ticket") return NextResponse.json({ ticket: await receiptTicket(slug, ref, token) });
    if (action === "verify") return NextResponse.json(await checkOnlinePayment(slug, ref, token));
    return NextResponse.json(await buyerSaysPaid(slug, ref, token, receiptUrl ?? null));
  } catch (e) {
    if (e instanceof OrderError) return NextResponse.json({ error: e.message }, { status: 404 });
    console.error("[order]", e);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
