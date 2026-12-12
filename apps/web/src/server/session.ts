import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { env } from "@/env";
import { isAdminEmail } from "./admin-emails";
import { randomToken, sha256 } from "./crypto";
import { getDb } from "./db";

export const SESSION_COOKIE = "sc_session";
const DAYS = 30;

/** Starts a session: a random token in an httpOnly cookie; only its hash is stored. */
export async function createSession(userId: string): Promise<void> {
  const token = randomToken();
  const h = await headers();
  const expiresAt = new Date(Date.now() + DAYS * 86_400_000);
  await getDb().session.create({
    data: {
      userId,
      tokenHash: sha256(token),
      userAgent: h.get("user-agent")?.slice(0, 300) ?? null,
      ip: (h.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || null,
      location:
        [h.get("x-vercel-ip-city"), h.get("x-vercel-ip-country")]
          .filter((x): x is string => Boolean(x))
          .map((x) => decodeURIComponent(x))
          .join(", ") || null,
      expiresAt,
    },
  });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env().NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/** The signed-in user for this request, or null. Cached per request. */
export const getCurrentUser = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const s = await getDb().session.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: true },
  });
  if (!s || s.revokedAt || s.expiresAt < new Date() || s.user.deactivatedAt) return null;
  // Refresh "last seen" at most every 10 minutes.
  if (Date.now() - s.lastSeenAt.getTime() > 600_000) {
    await getDb().session.update({ where: { id: s.id }, data: { lastSeenAt: new Date() } });
  }
  return s.user;
});

export async function requireUser(next = "/dashboard") {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token)
    await getDb().session.updateMany({
      where: { tokenHash: sha256(token) },
      data: { revokedAt: new Date() },
    });
  jar.delete(SESSION_COOKIE);
}

/** The first store the user owns or works in. */
export const STORE_COOKIE = "sc_store";

/** The store the seller is working on: the one they switched to, or their first store. */
export async function getPrimaryStore(userId: string) {
  const access = { OR: [{ ownerId: userId }, { members: { some: { userId } } }] };
  const picked = (await cookies()).get(STORE_COOKIE)?.value;
  if (picked) {
    const s = await getDb().store.findFirst({ where: { id: picked, ...access } });
    if (s) return s;
  }
  return getDb().store.findFirst({ where: access, orderBy: { createdAt: "asc" } });
}

/** All stores a user can manage, for the store switcher. */
export function getMyStores(userId: string) {
  return getDb().store.findMany({
    where: { OR: [{ ownerId: userId }, { members: { some: { userId } } }] },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, slug: true, logoUrl: true },
  });
}

/** Where to go after logging in: admins asking for /admin go straight there; sellers without a store set one up first. */
export async function afterLogin(
  user: { id: string; email: string },
  next: string | null | undefined,
): Promise<string> {
  const admin = isAdminEmail(user.email);
  if (admin && next?.startsWith("/admin")) return next;
  if (await getPrimaryStore(user.id)) return safeNext(next);
  return admin && !next?.startsWith("/onboarding") ? "/admin" : "/onboarding";
}

/** Only allow redirects to our own pages. */
export function safeNext(next: string | null | undefined, fallback = "/dashboard"): string {
  return next?.startsWith("/") && !next.startsWith("//") ? next : fallback;
}
