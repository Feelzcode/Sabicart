import type { Metadata } from "next";
import { POLICY_VERSION, sellerPolicies } from "@/lib/legal";
import { getDb } from "@/server/db";
import { requireUser } from "@/server/session";
import { getRules } from "@/server/trust";
import { AgreeButton } from "./agree";

export const metadata: Metadata = { title: "Seller policies" };

export default async function Policies() {
  const user = await requireUser("/dashboard/settings/policies");
  const [u, rules] = await Promise.all([
    getDb().user.findUniqueOrThrow({
      where: { id: user.id },
      select: { policyAcceptedAt: true, policyVersion: true },
    }),
    getRules(),
  ]);
  const current = u.policyAcceptedAt && u.policyVersion === POLICY_VERSION;
  return (
    <main className="mx-auto grid max-w-3xl gap-4 p-5 sm:p-8">
      <a href="/dashboard/settings" className="text-sm font-semibold text-muted">
        ← Settings
      </a>
      <h1 className="text-[28px] font-extrabold tracking-tight sm:text-3xl">Seller policies</h1>
      <p className="text-muted">
        The rules every KobaCart store follows. Part of the{" "}
        <a className="font-semibold text-emerald-deep underline" href="/legal">
          privacy policy and seller terms
        </a>
        .
      </p>
      <section className="grid gap-3 rounded-card border border-line bg-surface p-5 text-[15px] leading-relaxed">
        {sellerPolicies(rules.reportDays)}
      </section>
      {current ? (
        <p className="text-sm text-muted">
          ✓ You agreed on{" "}
          {u.policyAcceptedAt?.toLocaleDateString("en-NG", {
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
          . We keep a record of when you agreed.
        </p>
      ) : (
        <AgreeButton updated={Boolean(u.policyAcceptedAt)} />
      )}
      <a
        className="text-sm font-semibold text-emerald-deep"
        href="/legal#seller"
        target="_blank"
        rel="noopener"
      >
        Open a printable copy
      </a>
    </main>
  );
}
