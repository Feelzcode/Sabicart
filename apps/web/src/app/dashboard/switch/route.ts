import { NextResponse } from "next/server";
import { getMyStores, requireUser, STORE_COOKIE } from "@/server/session";

/** GET /dashboard/switch?store=<id>: work on another of your stores. */
export async function GET(req: Request) {
  const user = await requireUser("/dashboard");
  const url = new URL(req.url);
  const id = url.searchParams.get("store") ?? "";
  const mine = await getMyStores(user.id);
  const res = NextResponse.redirect(
    new URL(
      url.searchParams.get("to")?.startsWith("/dashboard")
        ? (url.searchParams.get("to") as string)
        : "/dashboard",
      url,
    ),
  );
  if (mine.some((s) => s.id === id))
    res.cookies.set(STORE_COOKIE, id, {
      httpOnly: true,
      sameSite: "lax",
      secure: url.protocol === "https:",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  return res;
}
