import { NextResponse } from "next/server";
import { CheckoutInput, createOrder, OrderError } from "@/server/orders/core";
import { returnTo } from "@/server/orders/return-url";

export const dynamic = "force-dynamic";

/** POST /api/store/<slug>/orders: the storefront checkout. Prices and stock are checked here, never trusted from the page. */
export async function POST(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const parsed = CheckoutInput.safeParse(body);
  if (!parsed.success)
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Please check your details." },
      { status: 400 },
    );
  // Where Paystack sends the buyer back: the store page, or the /w/ product link they bought from.
  const { base, back } = body as { base?: unknown; back?: unknown };
  const path = typeof back === "string" ? back : base;
  try {
    return NextResponse.json(await createOrder(slug, parsed.data, returnTo(req, slug, path)));
  } catch (e) {
    if (e instanceof OrderError) return NextResponse.json({ error: e.message }, { status: 409 });
    console.error("[checkout]", e);
    return NextResponse.json({ error: "We couldn't place your order. Please try again." }, { status: 500 });
  }
}
