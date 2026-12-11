"use client";

import { cn } from "@sabicart/ui";
import { useState, useTransition } from "react";
import { btn } from "@/components/ui";
import { begin, confirm } from "./actions";

const TYPES = [
  ["DELETE", "Delete my data"],
  ["EXPORT", "Send me a copy of my data"],
  ["CORRECT", "Correct my data"],
] as const;
const field = "mt-1 w-full rounded-xl border border-line p-3 text-[15px] font-normal";

export function DataForm({ role: r0, type: t0 }: { role: "BUYER" | "SELLER"; type?: "DELETE" | "EXPORT" }) {
  const [pending, start] = useTransition();
  const [role, setRole] = useState(r0);
  const [type, setType] = useState<(typeof TYPES)[number][0]>(t0 ?? "DELETE");
  const [email, setEmail] = useState("");
  const [reason, setReason] = useState("");
  const [id, setId] = useState("");
  const [code, setCode] = useState("");
  const [ref, setRef] = useState("");
  const [err, setErr] = useState("");
  return (
    <section className="grid w-full max-w-[520px] gap-4 rounded-[20px] border border-line bg-surface p-5 sm:p-6">
      {ref ? (
        <div className="grid justify-items-center gap-2 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-emerald-100 text-2xl text-emerald-700">
            ✓
          </span>
          <h1 className="text-xl font-extrabold">Request received</h1>
          <p className="text-sm text-muted">
            Reference <b>{ref}</b>. We’ll reply within 14 days and email you when it’s done.
          </p>
        </div>
      ) : id ? (
        <>
          <h1 className="text-xl font-extrabold">Check your email</h1>
          <p className="text-sm text-muted">We sent a 6-digit code to {email}. It expires in 15 minutes.</p>
          <label className="block text-sm font-bold">
            Code
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              className={cn(field, "text-center text-2xl tracking-[.4em]")}
            />
          </label>
          {err ? <p className="text-sm font-semibold text-red-700">{err}</p> : null}
          <button
            type="button"
            className={cn(btn.primary, "w-full")}
            disabled={pending || code.length !== 6}
            onClick={() =>
              start(async () => {
                setErr("");
                const x = await confirm(id, code);
                if (x.error) return setErr(x.error);
                setRef(x.reference ?? "");
              })
            }
          >
            Confirm request
          </button>
        </>
      ) : (
        <>
          <div>
            <h1 className="text-xl font-extrabold">Ask for your data or delete it</h1>
            <p className="text-sm text-muted">Under the Nigeria Data Protection Act 2023.</p>
          </div>
          <div className="flex gap-2">
            {(
              [
                ["BUYER", "I’m a buyer"],
                ["SELLER", "I’m a seller"],
              ] as const
            ).map(([v, l]) => (
              <button
                key={v}
                type="button"
                aria-pressed={role === v}
                onClick={() => setRole(v)}
                className="rounded-full border border-line px-3 py-1.5 text-sm font-semibold aria-pressed:border-navy aria-pressed:bg-navy-select"
              >
                {l}
              </button>
            ))}
          </div>
          <div className="grid gap-2">
            {TYPES.map(([v, l]) => (
              <label
                key={v}
                className={cn(
                  "flex items-center gap-2 rounded-xl border p-3 text-sm font-semibold",
                  type === v ? "border-navy bg-navy-select" : "border-line",
                )}
              >
                <input type="radio" name="t" checked={type === v} onChange={() => setType(v)} />
                {l}
              </label>
            ))}
          </div>
          {type === "DELETE" ? (
            <p className="rounded-xl bg-amber-50 p-3 text-[13px] text-amber-900">
              {role === "SELLER"
                ? "Your stores go offline and your account is deleted 30 days later. Open orders and reports must be finished first. "
                : ""}
              Order and payment records are kept where the law requires it, without your name or contact
              details.
            </p>
          ) : null}
          <label className="block text-sm font-bold">
            {role === "SELLER" ? "Email on your KobaCart account" : "Email you used for your orders"}
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
          </label>
          <label className="block text-sm font-bold">
            {type === "CORRECT" ? "What should we correct?" : "Reason"}{" "}
            {type === "CORRECT" ? null : <span className="font-normal text-muted">optional</span>}
            <input value={reason} onChange={(e) => setReason(e.target.value)} className={field} />
          </label>
          {err ? <p className="text-sm font-semibold text-red-700">{err}</p> : null}
          <button
            type="button"
            className={cn(btn.primary, "w-full")}
            disabled={pending || !email || (type === "CORRECT" && !reason.trim())}
            onClick={() =>
              start(async () => {
                setErr("");
                const x = await begin({ email, role, type, reason });
                if (x.error) return setErr(x.error);
                setId(x.id ?? "");
              })
            }
          >
            {pending ? "Sending…" : "Send code to confirm"}
          </button>
        </>
      )}
    </section>
  );
}
