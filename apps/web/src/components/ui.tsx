import { cn } from "@sabicart/ui";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";

export const btn = {
  primary:
    "inline-flex h-12 items-center justify-center gap-2 rounded-button bg-emerald px-5 font-bold text-white transition duration-200 ease-[var(--ease-tactile)] hover:-translate-y-px hover:bg-emerald-hover hover:shadow-[0_10px_22px_rgba(16,185,129,.25)] active:scale-[.97] disabled:pointer-events-none disabled:opacity-45",
  ghost:
    "inline-flex h-12 items-center justify-center gap-2 rounded-button border-[1.5px] border-line bg-surface px-5 font-bold text-ink transition hover:border-slate-400 active:scale-[.97] disabled:opacity-45",
  navy: "inline-flex h-12 items-center justify-center gap-2 rounded-button bg-navy px-5 font-bold text-white transition hover:bg-[#14233d] active:scale-[.97]",
};

export function Button({
  variant = "primary",
  className,
  ...p
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof btn }) {
  return <button {...p} className={cn(btn[variant], className)} />;
}

export function Field({
  label,
  hint,
  error,
  htmlFor,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-bold text-ink">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-[13px] font-semibold text-red-700">{error}</p>
      ) : hint ? (
        <p className="text-[13px] text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

const inputCls =
  "h-12 w-full rounded-button border-[1.5px] border-line bg-surface px-3.5 text-[15px] text-ink outline-none transition placeholder:text-slate-400 focus:border-emerald focus:shadow-[0_0_0_4px_rgba(16,185,129,.15)]";

export function Input({ className, ...p }: ComponentProps<"input">) {
  return <input {...p} className={cn(inputCls, className)} />;
}

export function Select({ className, ...p }: ComponentProps<"select">) {
  return <select {...p} className={cn(inputCls, "pr-8", className)} />;
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <section className={cn("rounded-card border border-line bg-surface p-5", className)}>{children}</section>
  );
}
