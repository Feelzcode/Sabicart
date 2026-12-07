"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { hmac, safeEqual, sixDigitCode } from "@/server/crypto";
import { getDb } from "@/server/db";
import { loginCodeEmail, sendEmail } from "@/server/email";
import { createSession, destroySession, getPrimaryStore, safeNext } from "@/server/session";

export type CodeState = { ok: boolean; error?: string; email?: string };

const emailSchema = z.email().max(200);
const codeHash = (email: string, code: string) => hmac(`login:${email}:${code}`);

/** Step 1: email a 6-digit code. At most 5 codes per email every 15 minutes. */
export async function requestCode(_: CodeState, form: FormData): Promise<CodeState> {
  const parsed = emailSchema.safeParse(
    String(form.get("email") ?? "")
      .trim()
      .toLowerCase(),
  );
  if (!parsed.success) return { ok: false, error: "Enter a valid email address" };
  const email = parsed.data;
  const db = getDb();
  const recent = await db.loginCode.count({
    where: { target: email, createdAt: { gt: new Date(Date.now() - 15 * 60_000) } },
  });
  if (recent >= 5)
    return { ok: false, error: "Too many codes. Please wait 15 minutes and try again.", email };
  const code = sixDigitCode();
  await db.loginCode.create({
    data: {
      target: email,
      channel: "EMAIL",
      codeHash: codeHash(email, code),
      expiresAt: new Date(Date.now() + 10 * 60_000),
    },
  });
  try {
    await sendEmail({ to: email, ...loginCodeEmail(code) });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "We couldn't send the email. Please try again in a moment.", email };
  }
  return { ok: true, email };
}

/** Step 2: check the code, create the account if new, start a session. */
export async function verifyCode(_: CodeState, form: FormData): Promise<CodeState> {
  const email = String(form.get("email") ?? "")
    .trim()
    .toLowerCase();
  const code = String(form.get("code") ?? "").replace(/\D/g, "");
  const next = String(form.get("next") ?? "");
  if (code.length !== 6) return { ok: false, error: "Enter the 6-digit code", email };
  const db = getDb();
  const lc = await db.loginCode.findFirst({
    where: { target: email, channel: "EMAIL", usedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!lc) return { ok: false, error: "That code has expired. Ask for a new one.", email };
  if (lc.attempts >= 5) return { ok: false, error: "Too many wrong tries. Ask for a new code.", email };
  if (!safeEqual(lc.codeHash, codeHash(email, code))) {
    await db.loginCode.update({ where: { id: lc.id }, data: { attempts: { increment: 1 } } });
    return { ok: false, error: "That code isn't right. Check the email and try again.", email };
  }
  const user = await db.user.upsert({
    where: { email },
    update: { emailVerifiedAt: new Date() },
    create: { email, firstName: "", emailVerifiedAt: new Date(), subscription: { create: {} } },
  });
  await db.loginCode.update({ where: { id: lc.id }, data: { usedAt: new Date(), userId: user.id } });
  await createSession(user.id);
  const store = await getPrimaryStore(user.id);
  redirect(store ? safeNext(next) : "/onboarding");
}

export async function signOut(): Promise<void> {
  await destroySession();
  redirect("/login");
}
