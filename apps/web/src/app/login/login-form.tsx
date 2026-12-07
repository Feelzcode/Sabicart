"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Button, btn, Field, Input } from "@/components/ui";
import { type CodeState, requestCode, verifyCode } from "./actions";

const GoogleIcon = () => (
  <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
    <path
      fill="#EA4335"
      d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.8 6C12.3 13.6 17.6 9.5 24 9.5z"
    />
    <path
      fill="#4285F4"
      d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 7l7.2 5.6c4.2-3.9 7.1-9.6 7.1-17z"
    />
    <path
      fill="#FBBC05"
      d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.8-6z"
    />
    <path
      fill="#34A853"
      d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.2-5.6c-2 1.4-4.7 2.3-8.7 2.3-6.4 0-11.7-4.1-13.6-9.8l-7.8 6C6.6 42.6 14.6 48 24 48z"
    />
  </svg>
);

export function LoginForm({
  next,
  google,
  googleError,
  initialEmail = "",
}: {
  next: string;
  google: boolean;
  googleError: boolean;
  initialEmail?: string;
}) {
  const [sent, send, sending] = useActionState<CodeState, FormData>(requestCode, { ok: false });
  const [checked, check, checking] = useActionState<CodeState, FormData>(verifyCode, { ok: false });
  const [stage, setStage] = useState<"email" | "code">("email");
  const [email, setEmail] = useState(initialEmail);
  const [wait, setWait] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (sent.ok) {
      setStage("code");
      setWait(30);
      setTimeout(() => codeRef.current?.focus(), 50);
    }
  }, [sent]);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  if (stage === "code")
    return (
      <div className="animate-[fadeUp_.4s_var(--ease-out)_both]">
        <h1 className="text-3xl font-extrabold tracking-tight">Check your email</h1>
        <p className="mt-2 text-muted">
          We sent a 6-digit code to <b className="text-ink">{email}</b>. It expires in 10 minutes.
        </p>
        <form action={check} className="mt-6 grid gap-4">
          <input type="hidden" name="email" value={email} />
          <input type="hidden" name="next" value={next} />
          <Field label="6-digit code" htmlFor="code" error={checked.error}>
            <Input
              ref={codeRef}
              id="code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="••••••"
              className="h-14 text-center text-2xl font-bold tracking-[.5em]"
              required
            />
          </Field>
          <Button disabled={checking}>{checking ? "Checking…" : "Continue"}</Button>
        </form>
        <form action={send} className="mt-4 flex items-center justify-between text-sm">
          <input type="hidden" name="email" value={email} />
          <button
            type="button"
            className="font-semibold text-muted underline underline-offset-4"
            onClick={() => setStage("email")}
          >
            Use another email
          </button>
          <button
            type="submit"
            disabled={wait > 0 || sending}
            className="font-bold text-emerald-deep disabled:text-muted"
          >
            {wait > 0 ? `Resend in ${wait}s` : sending ? "Sending…" : "Resend code"}
          </button>
        </form>
        {sent.error ? <p className="mt-3 text-sm font-semibold text-red-700">{sent.error}</p> : null}
      </div>
    );

  return (
    <div className="animate-[fadeUp_.4s_var(--ease-out)_both]">
      <h1 className="text-3xl font-extrabold tracking-tight">Log in or create your store</h1>
      <p className="mt-2 text-muted">No password needed. We'll email you a code.</p>
      {google ? (
        <>
          <a
            href={`/api/auth/google${next ? `?next=${encodeURIComponent(next)}` : ""}`}
            className={`${btn.ghost} mt-6 w-full`}
          >
            <GoogleIcon /> Continue with Google
          </a>
          {googleError ? (
            <p className="mt-2 text-sm font-semibold text-red-700">
              Google sign-in didn't work. Try again or use your email.
            </p>
          ) : null}
          <div className="my-5 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-muted">
            <span className="h-px flex-1 bg-line" />
            or
            <span className="h-px flex-1 bg-line" />
          </div>
        </>
      ) : (
        <div className="h-6" />
      )}
      <form action={send} className="grid gap-4">
        <Field label="Email" htmlFor="email" error={sent.error}>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </Field>
        <Button disabled={sending}>{sending ? "Sending code…" : "Email me a code"}</Button>
      </form>
      <p className="mt-6 text-center text-[13px] text-muted">
        By continuing you agree to SabiCart's terms and privacy policy.
      </p>
    </div>
  );
}
