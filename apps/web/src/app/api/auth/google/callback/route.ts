import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { env } from "@/env";
import { getDb } from "@/server/db";
import { createSession, getPrimaryStore, safeNext } from "@/server/session";

interface GoogleUser {
  sub: string;
  email: string;
  email_verified: boolean;
  given_name?: string;
  family_name?: string;
  picture?: string;
}

/** Google sends the user back here. Links to an existing account with the same verified email. */
export async function GET(req: Request) {
  const app = env().APP_URL.replace(/\/$/, "");
  const fail = () => NextResponse.redirect(`${app}/login?error=google`);
  const params = new URL(req.url).searchParams;
  const jar = await cookies();
  const saved = JSON.parse(jar.get("sc_oauth")?.value ?? "{}") as { state?: string; next?: string };
  jar.delete("sc_oauth");
  const code = params.get("code");
  if (!code || !saved.state || params.get("state") !== saved.state) return fail();

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env().GOOGLE_CLIENT_ID ?? "",
      client_secret: env().GOOGLE_CLIENT_SECRET ?? "",
      redirect_uri: `${app}/api/auth/google/callback`,
      grant_type: "authorization_code",
    }),
  });
  const token = (await tokenRes.json().catch(() => ({}))) as { access_token?: string };
  if (!token.access_token) return fail();
  const info = (await (
    await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${token.access_token}` },
    })
  ).json()) as GoogleUser;
  if (!info.email || !info.email_verified) return fail();

  const db = getDb();
  const email = info.email.toLowerCase();
  const existing = await db.user.findFirst({ where: { OR: [{ googleId: info.sub }, { email }] } });
  const user = existing
    ? await db.user.update({
        where: { id: existing.id },
        data: {
          googleId: info.sub,
          emailVerifiedAt: existing.emailVerifiedAt ?? new Date(),
          firstName: existing.firstName || info.given_name || "",
          lastName: existing.lastName || info.family_name || "",
          avatarUrl: existing.avatarUrl ?? info.picture ?? null,
        },
      })
    : await db.user.create({
        data: {
          email,
          googleId: info.sub,
          emailVerifiedAt: new Date(),
          firstName: info.given_name ?? "",
          lastName: info.family_name ?? "",
          avatarUrl: info.picture ?? null,
          subscription: { create: {} },
        },
      });
  await createSession(user.id);
  const store = await getPrimaryStore(user.id);
  return NextResponse.redirect(`${app}${store ? safeNext(saved.next) : "/onboarding"}`);
}
