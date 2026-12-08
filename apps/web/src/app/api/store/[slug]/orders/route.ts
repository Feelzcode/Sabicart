import { NextResponse } from "next/server";
import { CheckoutInput, createOrder, OrderError } from "@/server/orders/core";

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
  try {
    return NextResponse.json(await createOrder(slug, parsed.data));
  } catch (e) {
    if (e instanceof OrderError) return NextResponse.json({ error: e.message }, { status: 409 });
    console.error("[checkout]", e);
    return NextResponse.json({ error: "We couldn't place your order. Please try again." }, { status: 500 });
  }
}
