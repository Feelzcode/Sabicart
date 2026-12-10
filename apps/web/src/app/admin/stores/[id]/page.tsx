import { type CountryCode, formatMoney } from "@sabicart/core";
import { notFound } from "next/navigation";
import { storeUrl } from "@/lib/store-url";
import { TEMPLATES } from "@/lib/templates";
import { requireAdmin } from "@/server/admin";
import { getDb } from "@/server/db";
import { Box, PageTitle, PlanBadge, StatusBadge } from "../../ui";
import { StoreActions } from "./store-actions";

export default async function StoreDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = await requireAdmin();
  const db = getDb();
  const s = await db.store.findUnique({
    where: { id },
    include: {
      owner: { include: { subscription: true } },
      paymentSetting: true,
      _count: { select: { products: true, orders: true } },
    },
  });
  if (!s) notFound();
  const [paid, log] = await Promise.all([
    db.order.aggregate({ where: { storeId: id, paidAt: { not: null } }, _sum: { total: true } }),
    db.auditLog.findMany({
      where: { storeId: id },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: { user: { select: { email: true } } },
    }),
  ]);
  const c = s.country as CountryCode;
  const pay = s.paymentSetting;
  const rows: [string, React.ReactNode][] = [
    [
      "Owner",
      <>
        {[s.owner.firstName, s.owner.lastName].filter(Boolean).join(" ") || "—"}
        <small className="block text-muted">
          {s.owner.email}
          {s.owner.phone ? ` · ${s.owner.phone}` : ""}
        </small>
      </>,
    ],
    ["Plan", <PlanBadge key="p" plan={s.owner.subscription?.plan ?? "STARTER"} />],
    [
      "Getting paid",
      [
        pay?.onlineEnabled
          ? pay.mode === "OWN_PAYSTACK"
            ? "Own Paystack"
            : `KobaCart Pay${pay.accountName ? ` · ${pay.accountName}` : ""}${pay.bankVerifiedAt ? " ✓" : ""}`
          : null,
        pay?.transferEnabled ? "Bank transfer" : null,
      ]
        .filter(Boolean)
        .join(" + ") || "Not set up",
    ],
    ["Template", TEMPLATES.find((t) => t.id === s.templateId)?.name ?? s.templateId],
    ["Products / orders", `${s._count.products} / ${s._count.orders}`],
    ["Sales (all time)", formatMoney(paid._sum.total ?? 0, c)],
    ["Country", `${s.country} · ${s.currency}`],
    ["Joined", s.createdAt.toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric" })],
  ];
  return (
    <>
      <a href="/admin/stores" className="mb-2 inline-block text-sm font-semibold text-muted hover:text-ink">
        ← All stores
      </a>
      <PageTitle right={<StatusBadge status={s.status} held={s.payoutsHeld} />}>{s.name}</PageTitle>
      {s.ownerId === admin.id ? (
        <a
          href={`/dashboard/switch?store=${s.id}&to=/dashboard/products`}
          className="mb-4 flex items-center justify-between gap-3 rounded-card bg-navy p-4 text-white"
        >
          <span>
            <b className="block">This is your store</b>
            <small className="text-slate-300">
              Add or edit products, see orders and change payments in the seller dashboard.
            </small>
          </span>
          <span className="flex-none rounded-button bg-emerald px-4 py-2 text-sm font-bold">
            Manage store →
          </span>
        </a>
      ) : (
        <p className="mb-4 rounded-card border border-line bg-surface p-4 text-sm text-muted">
          To add or edit products here, log in as <b className="text-ink">{s.owner.email}</b>. Admins can see
          stores but don't edit a seller's products.
        </p>
      )}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Box
          title="Details"
          right={
            <a
              href={storeUrl(s.slug)}
              target="_blank"
              rel="noopener"
              className="text-sm font-bold text-emerald-deep"
            >
              View store ↗
            </a>
          }
        >
          <dl className="divide-y divide-line rounded-xl border border-line text-sm">
            {rows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 px-3 py-2.5">
                <dt className="text-muted">{k}</dt>
                <dd className="text-right">{v}</dd>
              </div>
            ))}
          </dl>
        </Box>
        <div>
          <Box title="Actions">
            <StoreActions id={s.id} held={s.payoutsHeld} suspended={s.status === "DEACTIVATED"} />
          </Box>
          <Box title="History">
            {log.length ? (
              <ul className="grid gap-2 text-sm">
                {log.map((l) => (
                  <li key={l.id} className="border-b border-line pb-2 last:border-0">
                    <b>{l.action.replace("admin.", "").replace(/_/g, " ")}</b>
                    {(l.meta as { note?: string } | null)?.note ? (
                      <> · {(l.meta as { note: string }).note}</>
                    ) : null}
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
              <p className="text-sm text-muted">No admin actions yet.</p>
            )}
          </Box>
        </div>
      </div>
    </>
  );
}
