import { formatMoney, type PlanId } from "@sabicart/core";
import { getDb } from "@/server/db";
import { mrr } from "../data";
import { Box, Kpi, PageTitle, PlanBadge, td, th } from "../ui";

export default async function Subscriptions() {
  const db = getDb();
  const [counts, users, revenue, subs] = await Promise.all([
    db.subscription.groupBy({ by: ["plan"], _count: true }),
    db.user.count(),
    mrr(),
    db.subscription.findMany({
      where: { plan: { not: "STARTER" } },
      orderBy: { currentPeriodEnd: "asc" },
      take: 200,
      include: {
        user: { select: { email: true, firstName: true, ownedStores: { select: { name: true }, take: 1 } } },
      },
    }),
  ]);
  const n = (p: PlanId) => counts.find((c) => c.plan === p)?._count ?? 0;
  const starter = Math.max(n("STARTER"), users - n("GROWTH") - n("PRO"));
  const total = Math.max(1, starter + n("GROWTH") + n("PRO"));
  const cat = await (await import("@/server/billing")).getCatalog();
  const price = (p: PlanId, i: string) =>
    formatMoney(p === "STARTER" ? 0 : cat[p][i === "YEARLY" ? "YEARLY" : "MONTHLY"], "NG");
  return (
    <>
      <PageTitle>Subscriptions</PageTitle>
      <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Kpi
          navy
          label="Monthly recurring revenue"
          value={formatMoney(revenue, "NG")}
          sub="Yearly plans counted monthly"
        />
        <Kpi
          label="Growth"
          value={n("GROWTH")}
          sub={`${price("GROWTH", "MONTHLY")}/mo or ${price("GROWTH", "YEARLY")}/yr`}
        />
        <Kpi
          label="Pro"
          value={n("PRO")}
          sub={`${price("PRO", "MONTHLY")}/mo or ${price("PRO", "YEARLY")}/yr`}
        />
        <Kpi label="Starter (free)" value={starter} sub="Upgrade target" />
      </div>
      <Box title="Plan mix">
        <div className="flex h-3.5 gap-0.5 overflow-hidden rounded-full">
          <i className="bg-slate-300" style={{ flex: starter }} />
          <i className="bg-emerald" style={{ flex: n("GROWTH") }} />
          <i className="bg-navy" style={{ flex: n("PRO") }} />
        </div>
        <p className="mt-2 text-sm text-muted">
          {Math.round((starter / total) * 100)}% Starter · {Math.round((n("GROWTH") / total) * 100)}% Growth ·{" "}
          {Math.round((n("PRO") / total) * 100)}% Pro
        </p>
      </Box>
      <section className="overflow-x-auto rounded-card border border-line bg-surface">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr>
              <th className={th}>Seller</th>
              <th className={th}>Plan</th>
              <th className={th}>Billing</th>
              <th className={`${th} text-right`}>Amount</th>
              <th className={th}>Renews</th>
              <th className={th}>Status</th>
            </tr>
          </thead>
          <tbody>
            {subs.map((s) => (
              <tr key={s.id}>
                <td className={td}>
                  <b>{s.user.ownedStores[0]?.name ?? s.user.firstName ?? "—"}</b>
                  <small className="block text-muted">{s.user.email}</small>
                </td>
                <td className={td}>
                  <PlanBadge plan={s.plan} />
                </td>
                <td className={td}>{s.interval === "YEARLY" ? "Yearly" : "Monthly"}</td>
                <td className={`${td} text-right`}>{price(s.plan, s.interval)}</td>
                <td className={td}>
                  {s.currentPeriodEnd
                    ? s.currentPeriodEnd.toLocaleDateString("en-NG", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })
                    : "—"}
                </td>
                <td className={td}>
                  {s.status === "ACTIVE"
                    ? "Paid"
                    : s.status === "PAST_DUE"
                      ? "Payment failed"
                      : s.status === "TRIALING"
                        ? "Trial"
                        : "Cancelled"}
                  {s.cancelAtPeriodEnd ? " · ends at period end" : ""}
                </td>
              </tr>
            ))}
            {!subs.length ? (
              <tr>
                <td colSpan={6} className={`${td} py-10 text-center text-muted`}>
                  No paid plans yet. Plan billing arrives with the billing step.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>
    </>
  );
}
