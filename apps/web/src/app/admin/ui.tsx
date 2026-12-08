import { cn } from "@sabicart/ui";
import type { ReactNode } from "react";

export const PageTitle = ({ children, right }: { children: ReactNode; right?: ReactNode }) => (
  <header className="mb-5 flex flex-wrap items-center gap-3">
    <h1 className="mr-auto text-[26px] font-extrabold tracking-tight">{children}</h1>
    {right}
  </header>
);

export const Kpi = ({
  label,
  value,
  sub,
  navy,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  navy?: boolean;
}) => (
  <div
    className={cn(
      "rounded-card border p-4",
      navy ? "border-navy bg-navy text-white" : "border-line bg-surface",
    )}
  >
    <small className={cn("block text-[13px] font-semibold", navy ? "text-slate-400" : "text-muted")}>
      {label}
    </small>
    <b className="mt-1.5 block text-2xl tracking-tight">{value}</b>
    {sub ? <span className={cn("text-[12.5px]", navy ? "text-emerald" : "text-muted")}>{sub}</span> : null}
  </div>
);

export const Box = ({
  title,
  right,
  children,
  flush,
}: {
  title?: ReactNode;
  right?: ReactNode;
  children: ReactNode;
  flush?: boolean;
}) => (
  <section
    className={cn(
      "mb-4 rounded-card border border-line bg-surface",
      flush ? "overflow-x-auto" : "p-4 sm:p-5",
    )}
  >
    {title ? (
      <div
        className={cn(
          "mb-3 flex items-center justify-between gap-3",
          flush && "mb-0 border-b border-line p-4",
        )}
      >
        <h2 className="text-[17px] font-bold">{title}</h2>
        {right}
      </div>
    ) : null}
    {children}
  </section>
);

const PLAN_CLS = {
  STARTER: "bg-sub text-muted",
  GROWTH: "bg-emerald/15 text-emerald-deep",
  PRO: "bg-navy text-white",
} as const;
export const PlanBadge = ({ plan }: { plan: keyof typeof PLAN_CLS }) => (
  <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-xs font-bold", PLAN_CLS[plan])}>
    {plan === "STARTER" ? "Starter" : plan === "GROWTH" ? "Growth" : "Pro"}
  </span>
);

export function StatusBadge({
  status,
  held,
}: {
  status: "ACTIVE" | "PAUSED" | "DEACTIVATED";
  held: boolean;
}) {
  const [label, cls] =
    status === "DEACTIVATED"
      ? ["Suspended", "bg-red-100 text-red-700"]
      : held
        ? ["Payouts held", "bg-orange-100 text-orange-800"]
        : status === "PAUSED"
          ? ["Paused", "bg-amber-100 text-amber-800"]
          : ["Active", "bg-emerald/15 text-emerald-deep"];
  return (
    <span className={cn("inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold", cls)}>
      {label}
    </span>
  );
}

export const th =
  "whitespace-nowrap bg-sub px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-muted";
export const td = "border-t border-line px-4 py-3 align-middle";
