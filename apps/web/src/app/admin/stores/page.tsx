import { type CountryCode, formatMoney } from "@sabicart/core";
import type { Prisma } from "@sabicart/db";
import { TEMPLATES } from "@/lib/templates";
import { requireAdmin } from "@/server/admin";
import { getDb } from "@/server/db";
import { DEMO_KITS } from "@/server/demo-kits";
import { PageTitle, PlanBadge, StatusBadge, td, th } from "../ui";
import { DemoForm } from "./demo-form";

export default async function Stores({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; plan?: string; status?: string }>;
}) {
  const admin = await requireAdmin();
  const { q = "", plan = "", status = "" } = await searchParams;
  const where: Prisma.StoreWhereInput = {
    AND: [
      q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { slug: { contains: q, mode: "insensitive" } },
              { owner: { email: { contains: q, mode: "insensitive" } } },
              { owner: { firstName: { contains: q, mode: "insensitive" } } },
            ],
          }
        : {},
      plan === "STARTER"
        ? { owner: { OR: [{ subscription: null }, { subscription: { plan: "STARTER" } }] } }
        : plan
          ? { owner: { subscription: { plan: plan as "GROWTH" | "PRO" } } }
          : {},
      status === "held"
        ? { payoutsHeld: true, status: { not: "DEACTIVATED" } }
        : status === "suspended"
          ? { status: "DEACTIVATED" }
          : status === "active"
            ? { status: "ACTIVE", payoutsHeld: false }
            : {},
    ],
  };
  const db = getDb();
  const since = new Date(Date.now() - 30 * 86_400_000);
  const [total, stores] = await Promise.all([
    db.store.count(),
    db.store.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        name: true,
        slug: true,
        category: true,
        country: true,
        status: true,
        payoutsHeld: true,
        owner: {
          select: { firstName: true, lastName: true, email: true, subscription: { select: { plan: true } } },
        },
        _count: { select: { products: true } },
      },
    }),
  ]);
  const sales = await db.order.groupBy({
    by: ["storeId"],
    where: { storeId: { in: stores.map((s) => s.id) }, paidAt: { gte: since } },
    _sum: { total: true },
    _count: true,
  });
  const sm = new Map(sales.map((s) => [s.storeId, s]));
  const sel = "h-10 rounded-button border border-line bg-surface px-3 text-sm";
  return (
    <>
      <PageTitle>All stores</PageTitle>
      <DemoForm
        email={admin.email}
        kits={Object.entries(DEMO_KITS).map(([k, v]) => [k, v.label])}
        templates={TEMPLATES.map((t) => [t.id, t.name])}
      />
      <form className="mb-4 flex flex-wrap items-center gap-2">
        <input
          name="q"
          defaultValue={q}
          placeholder="Search stores, owners or emails"
          className="h-10 min-w-0 flex-1 rounded-button border border-line bg-surface px-3 text-sm sm:max-w-xs"
        />
        <select name="plan" defaultValue={plan} className={sel} aria-label="Plan">
          <option value="">All plans</option>
          <option value="STARTER">Starter</option>
          <option value="GROWTH">Growth</option>
          <option value="PRO">Pro</option>
        </select>
        <select name="status" defaultValue={status} className={sel} aria-label="Status">
          <option value="">Any status</option>
          <option value="active">Active</option>
          <option value="held">Payouts held</option>
          <option value="suspended">Suspended</option>
        </select>
        <button type="submit" className="h-10 rounded-button bg-navy px-4 text-sm font-bold text-white">
          Filter
        </button>
        <span className="text-sm text-muted">
          {stores.length} of {total}
        </span>
      </form>
      <section className="overflow-x-auto rounded-card border border-line bg-surface">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr>
              <th className={th}>Store</th>
              <th className={th}>Owner</th>
              <th className={th}>Plan</th>
              <th className={`${th} text-right`}>Sales · 30d</th>
              <th className={th}>Status</th>
              <th className={th} />
            </tr>
          </thead>
          <tbody>
            {stores.map((s) => {
              const x = sm.get(s.id);
              return (
                <tr key={s.id} className="hover:bg-sub">
                  <td className={td}>
                    <b>{s.name}</b>
                    <small className="block text-muted">
                      /{s.slug} · {s.category.toLowerCase()} · {s._count.products} products
                    </small>
                  </td>
                  <td className={td}>
                    {[s.owner.firstName, s.owner.lastName].filter(Boolean).join(" ") || "—"}
                    <small className="block text-muted">{s.owner.email}</small>
                  </td>
                  <td className={td}>
                    <PlanBadge plan={s.owner.subscription?.plan ?? "STARTER"} />
                  </td>
                  <td className={`${td} whitespace-nowrap text-right`}>
                    {formatMoney(x?._sum.total ?? 0, s.country as CountryCode)}
                    <small className="block text-muted">{x?._count ?? 0} orders</small>
                  </td>
                  <td className={td}>
                    <StatusBadge status={s.status} held={s.payoutsHeld} />
                  </td>
                  <td className={`${td} text-right`}>
                    <a
                      href={`/admin/stores/${s.id}`}
                      className="rounded-lg border border-line px-3 py-1.5 font-semibold hover:border-slate-400"
                    >
                      Manage
                    </a>
                  </td>
                </tr>
              );
            })}
            {!stores.length ? (
              <tr>
                <td colSpan={6} className={`${td} py-10 text-center text-muted`}>
                  No stores match.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>
    </>
  );
}
