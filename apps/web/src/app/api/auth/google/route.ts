import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { env, googleEnabled } from "@/env";
import { randomToken } from "@/server/crypto";

/** Starts Google sign-in. */
export async function GET(req: Request) {
  if (!googleEnabled()) return NextResponse.redirect(new URL("/login?error=google", env().APP_URL));
  const state = randomToken(16);
  const next = new URL(req.url).searchParams.get("next") ?? "";
  (await cookies()).set("sc_oauth", JSON.stringify({ state, next }), {
    httpOnly: true,
    secure: env().NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: env().GOOGLE_CLIENT_ID ?? "",
    redirect_uri: `${env().APP_URL.replace(/\/$/, "")}/api/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  }).toString();
  return NextResponse.redirect(url);
}
