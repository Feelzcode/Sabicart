import { Card } from "@/components/ui";
import { getDb } from "@/server/db";

export default async function AdminHome() {
  const db = getDb();
  const day = new Date(Date.now() - 86_400_000);
  const [sellers, stores, newStores, products] = await Promise.all([
    db.user.count(),
    db.store.count(),
    db.store.count({ where: { createdAt: { gt: day } } }),
    db.product.count(),
  ]);
  const latest = await db.store.findMany({
    orderBy: { createdAt: "desc" },
    take: 10,
    select: {
      id: true,
      name: true,
      slug: true,
      country: true,
      createdAt: true,
      owner: { select: { email: true } },
    },
  });
  const stats = [
    ["Accounts", sellers],
    ["Stores", stores],
    ["New stores (24h)", newStores],
    ["Products", products],
  ] as const;
  return (
    <div className="grid gap-5">
      <h1 className="text-3xl font-extrabold tracking-tight">Overview</h1>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {stats.map(([l, n]) => (
          <Card key={l}>
            <small className="text-sm text-muted">{l}</small>
            <b className="mt-1 block text-3xl">{n}</b>
          </Card>
        ))}
      </div>
      <Card>
        <h2 className="mb-3 text-lg font-bold">Latest stores</h2>
        <ul className="divide-y divide-line">
          {latest.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
              <span>
                <b>{s.name}</b>{" "}
                <span className="text-muted">
                  /{s.slug} · {s.country}
                </span>
              </span>
              <span className="text-muted">
                {s.owner.email} ·{" "}
                {s.createdAt.toLocaleDateString("en-NG", { day: "numeric", month: "short" })}
              </span>
            </li>
          ))}
          {!latest.length ? <li className="py-2.5 text-sm text-muted">No stores yet.</li> : null}
        </ul>
      </Card>
    </div>
  );
}
