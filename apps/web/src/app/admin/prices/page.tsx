import { formatMoney } from "@sabicart/core";
import { getCatalog, getFeatures } from "@/server/billing";
import { getDb } from "@/server/db";
import { Box, PageTitle, PlanBadge, td, th } from "../ui";
import { DomainRow, EndGrant, FeatureSwitch, GiveForm, PriceForm } from "./forms";

export const dynamic = "force-dynamic";

export default async function Prices() {
  const db = getDb();
  const [cat, feat, grants, buys, domains] = await Promise.all([
    getCatalog(),
    getFeatures(),
    db.subscription.findMany({
      where: { grantedById: { not: null }, plan: { not: "STARTER" } },
      include: { user: { select: { email: true, ownedStores: { select: { name: true }, take: 1 } } } },
      orderBy: { currentPeriodEnd: "asc" },
    }),
    db.purchase.findMany({
      where: { status: { in: ["PAID", "DUPLICATE"] } },
      orderBy: { paidAt: "desc" },
      take: 40,
      include: { user: { select: { email: true } }, store: { select: { name: true } } },
    }),
    db.domain.findMany({
      where: { status: { not: "VERIFIED" } },
      orderBy: { createdAt: "asc" },
      include: {
        store: {
          select: {
            id: true,
            name: true,
            purchases: { where: { kind: "DOMAIN_NEW", status: "PAID", done: false }, select: { item: true } },
          },
        },
      },
    }),
  ]);
  const naira = (k: number) => Math.round(k / 100);
  return (
    <>
      <PageTitle>Prices &amp; switches</PageTitle>
      <Box title="Prices">
        <p className="-mt-1 mb-3 text-sm text-muted">
          Every price sellers see comes from here. New prices apply to new purchases. Sellers on a plan keep
          their price until it renews.
        </p>
        <PriceForm
          init={{
            plans: {
              GROWTH: { MONTHLY: naira(cat.GROWTH.MONTHLY), YEARLY: naira(cat.GROWTH.YEARLY) },
              PRO: { MONTHLY: naira(cat.PRO.MONTHLY), YEARLY: naira(cat.PRO.YEARLY) },
            },
            slots: naira(cat.slots),
            tplGrowth: naira(cat.tplGrowth),
            tplPro: naira(cat.tplPro),
            badge: naira(cat.badge),
            domainConnect: naira(cat.domainConnect),
            domainNew: naira(cat.domainNew),
            tlds: cat.tlds.map(([t, p]) => [t, naira(p)]),
            wa: cat.wa.map(([n, p]) => [n, naira(p)]),
          }}
        />
      </Box>
      <Box title="Paid features">
        <p className="-mt-1 mb-2 text-sm text-muted">
          Live: sellers can buy it. Coming soon: sellers see it but can’t buy yet. Off: hidden.
        </p>
        <FeatureSwitch state={feat} />
      </Box>
      <Box title="Domain work to do">
        {domains.length ? (
          <div className="grid gap-2">
            {domains.map((d) => (
              <DomainRow
                key={d.id}
                id={d.id}
                host={d.hostname}
                store={d.store.name}
                register={d.store.purchases.some((p) => p.item === d.hostname)}
                status={d.status}
              />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">
            Nothing waiting. Paid domains show here until you connect them in Vercel (Project → Settings →
            Domains).
          </p>
        )}
      </Box>
      <Box title="Give a plan by hand">
        <p className="-mt-1 mb-3 text-sm text-muted">
          For sellers who pay you by bank transfer. The plan ends on the date you pick unless they pay online
          before then.
        </p>
        <GiveForm />
        {grants.length ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px]">
              <thead>
                <tr>
                  <th className={th}>Seller</th>
                  <th className={th}>Plan</th>
                  <th className={th}>Until</th>
                  <th className={th}>Note</th>
                  <th className={th} />
                </tr>
              </thead>
              <tbody>
                {grants.map((g) => (
                  <tr key={g.id}>
                    <td className={td}>
                      <b className="block">{g.user.ownedStores[0]?.name ?? "—"}</b>
                      <small className="text-muted">{g.user.email}</small>
                    </td>
                    <td className={td}>
                      <PlanBadge plan={g.plan} />
                    </td>
                    <td className={td}>
                      {g.currentPeriodEnd?.toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td className={td}>{g.grantNote ?? "—"}</td>
                    <td className={td}>
                      <EndGrant userId={g.userId} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </Box>
      <Box title="Recent purchases" flush>
        {buys.length ? (
          <table className="w-full min-w-[620px]">
            <thead>
              <tr>
                <th className={th}>Date</th>
                <th className={th}>Seller</th>
                <th className={th}>Item</th>
                <th className={`${th} text-right`}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {buys.map((b) => (
                <tr key={b.id}>
                  <td className={td}>
                    {b.paidAt?.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                  </td>
                  <td className={td}>
                    <b className="block">{b.store?.name ?? "Account"}</b>
                    <small className="text-muted">{b.user.email}</small>
                  </td>
                  <td className={td}>
                    {String((b.meta as { label?: string } | null)?.label ?? b.item)}
                    {b.status === "DUPLICATE" ? (
                      <b className="ml-2 text-xs text-red-700">Paid twice · refund</b>
                    ) : null}
                  </td>
                  <td className={`${td} text-right`}>{formatMoney(b.amount - b.creditUsed, "NG")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="p-4 text-sm text-muted">
            No purchases yet. They show here once Paystack confirms them.
          </p>
        )}
      </Box>
    </>
  );
}
