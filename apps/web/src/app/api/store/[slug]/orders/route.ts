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
  // Where Paystack sends the buyer back: the same store address they're shopping on.
  const url = new URL(req.url);
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? url.host;
  const proto = req.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  const b = (body as { base?: unknown }).base;
  const base = typeof b === "string" && /^(\/s\/[a-z0-9-]+)?$/.test(b) ? b : `/s/${slug}`;
  try {
    return NextResponse.json(await createOrder(slug, parsed.data, `${proto}://${host}${base || "/"}`));
  } catch (e) {
    if (e instanceof OrderError) return NextResponse.json({ error: e.message }, { status: 409 });
    console.error("[checkout]", e);
    return NextResponse.json({ error: "We couldn't place your order. Please try again." }, { status: 500 });
  }
}
