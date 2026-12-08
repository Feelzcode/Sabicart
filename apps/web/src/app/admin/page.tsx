import { formatMoney } from "@sabicart/core";
import { getDb } from "@/server/db";
import { gmvSince, mrr } from "./data";
import { Box, Kpi, PageTitle, PlanBadge, StatusBadge, td } from "./ui";

export default async function AdminHome() {
  const db = getDb();
  const day = new Date(Date.now() - 86_400_000);
  const month = new Date(Date.now() - 30 * 86_400_000);
  const [stores, paid, newStores, products, revenue, gmv, attention, latest, log] = await Promise.all([
    db.store.count(),
    db.subscription.count({ where: { plan: { not: "STARTER" } } }),
    db.store.count({ where: { createdAt: { gt: day } } }),
    db.product.count({ where: { status: { not: "ARCHIVED" } } }),
    mrr(),
    gmvSince(month),
    db.store.findMany({
      where: { OR: [{ payoutsHeld: true }, { status: "DEACTIVATED" }] },
      take: 6,
      orderBy: { updatedAt: "desc" },
      select: { id: true, name: true, status: true, payoutsHeld: true },
    }),
    db.store.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        name: true,
        slug: true,
        category: true,
        status: true,
        payoutsHeld: true,
        createdAt: true,
        owner: { select: { email: true, subscription: { select: { plan: true } } } },
      },
    }),
    db.auditLog.findMany({
      where: { action: { startsWith: "admin." } },
      orderBy: { createdAt: "desc" },
      take: 6,
      include: { store: { select: { name: true } }, user: { select: { email: true } } },
    }),
  ]);
  return (
    <>
      <PageTitle>Overview</PageTitle>
      <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Kpi
          navy
          label="Monthly recurring revenue"
          value={formatMoney(revenue, "NG")}
          sub={`${paid} paid plan${paid === 1 ? "" : "s"}`}
        />
        <Kpi label="Stores" value={stores} sub={`${newStores} new in the last 24h`} />
        <Kpi label="Free (Starter) stores" value={Math.max(0, stores - paid)} sub="Upgrade target" />
        <Kpi
          label="Sales through stores · 30 days"
          value={formatMoney(gmv, "NG")}
          sub={`${products} products listed`}
        />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Box
          title="Latest stores"
          right={
            <a href="/admin/stores" className="text-sm font-bold text-emerald-deep">
              See all
            </a>
          }
          flush
        >
          <table className="w-full text-sm">
            <tbody>
              {latest.map((s) => (
                <tr key={s.id} className="hover:bg-sub">
                  <td className={td}>
                    <a href={`/admin/stores/${s.id}`} className="font-bold hover:underline">
                      {s.name}
                    </a>
                    <small className="block text-muted">{s.owner.email}</small>
                  </td>
                  <td className={td}>
                    <PlanBadge plan={s.owner.subscription?.plan ?? "STARTER"} />
                  </td>
                  <td className={td}>
                    <StatusBadge status={s.status} held={s.payoutsHeld} />
                  </td>
                  <td className={`${td} whitespace-nowrap text-right text-muted`}>
                    {s.createdAt.toLocaleDateString("en-NG", { day: "numeric", month: "short" })}
                  </td>
                </tr>
              ))}
              {!latest.length ? (
                <tr>
                  <td className={`${td} text-muted`}>No stores yet.</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </Box>
        <div>
          <Box title="Needs your attention">
            {attention.length ? (
              <ul className="grid gap-2">
                {attention.map((s) => (
                  <li key={s.id}>
                    <a
                      href={`/admin/stores/${s.id}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2.5 hover:border-slate-400"
                    >
                      <b className="text-sm">{s.name}</b>
                      <StatusBadge status={s.status} held={s.payoutsHeld} />
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">All clear. No held or suspended stores.</p>
            )}
          </Box>
          <Box title="Recent admin actions">
            {log.length ? (
              <ul className="grid gap-2 text-sm">
                {log.map((l) => (
                  <li key={l.id} className="border-b border-line pb-2 last:border-0">
                    <b>{l.store?.name ?? "Platform"}</b> · {l.action.replace("admin.", "").replace(/_/g, " ")}
                    <small className="block text-muted">
                      {l.user?.email} ·{" "}
                      {l.createdAt.toLocaleString("en-NG", {
                        day: "numeric",
                        month: "short",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </small>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">Nothing yet.</p>
            )}
          </Box>
        </div>
      </div>
    </>
  );
}
