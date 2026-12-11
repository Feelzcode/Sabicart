import { type CountryCode, formatMoney } from "@sabicart/core";
import { cn } from "@sabicart/ui";
import { stageLabel, stageTone } from "@/lib/case-stage";
import { TYPES } from "@/server/data-requests";
import { getDb } from "@/server/db";
import { getRules, OPEN_STAGES } from "@/server/trust";
import { Box, Kpi, PageTitle } from "../ui";
import { DataRow, ModRow, RulesForm, TrustedForm } from "./ui";

const TABS = [
  ["", "Overview"],
  ["cases", "Cases"],
  ["refunds", "Refunds"],
  ["reviews", "Reviews"],
  ["rules", "Risk rules"],
  ["trusted", "Trusted sellers"],
  ["data", "Data requests"],
  ["audit", "Audit log"],
] as const;

const day = (d: Date) => d.toLocaleDateString("en-NG", { day: "numeric", month: "short" });

export default async function TrustAdmin({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; f?: string }>;
}) {
  const { tab = "", f } = await searchParams;
  const db = getDb();
  const [escalated, open, flagged, data, failed] = await Promise.all([
    db.case.count({ where: { stage: "ESCALATED" } }),
    db.case.count({ where: { stage: { in: [...OPEN_STAGES] } } }),
    db.review.count({ where: { OR: [{ flag: { not: null } }, { status: "PENDING" }] } }),
    db.dataRequest.count({ where: { status: "CONFIRMED" } }),
    db.order.count({ where: { refundStatus: { in: ["FAILED", "DISPUTED"] } } }),
  ]);
  let body: React.ReactNode = null;

  if (tab === "") {
    body = (
      <>
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Kpi navy label="Waiting on KobaCart" value={escalated} sub="Cases to decide" />
          <Kpi label="Open cases" value={open} sub="All stages" />
          <Kpi label="Reviews to check" value={flagged} />
          <Kpi label="Refund problems" value={failed} sub="Failed or disputed" />
          <Kpi label="Data requests" value={data} sub="Confirmed, to handle" />
        </div>
        <Box title="How this works">
          <ul className="grid list-disc gap-1 pl-5 text-sm text-muted">
            <li>Buyers report a problem; the seller gets the chance to fix it first.</li>
            <li>Either side can ask KobaCart to step in. Decide with the evidence from both sides.</li>
            <li>Only cases where the seller was at fault count against Trusted seller.</li>
            <li>
              KobaCart doesn’t hold seller money. Online refunds go through Paystack; transfer refunds are
              sent by the seller.
            </li>
            <li>Every decision is written to the audit log with its reason.</li>
          </ul>
        </Box>
      </>
    );
  }

  if (tab === "cases") {
    const closed = f === "closed";
    const cases = await db.case.findMany({
      where: { stage: closed ? { notIn: [...OPEN_STAGES] } : { in: [...OPEN_STAGES] } },
      orderBy: [{ updatedAt: "desc" }],
      take: 200,
      include: { order: { select: { reference: true } }, store: { select: { name: true } } },
    });
    cases.sort((a, b) => Number(b.stage === "ESCALATED") - Number(a.stage === "ESCALATED"));
    body = (
      <Box
        title={closed ? "Closed cases" : "Open cases"}
        right={
          <a
            className="text-sm font-semibold text-emerald-deep"
            href={closed ? "?tab=cases" : "?tab=cases&f=closed"}
          >
            {closed ? "Show open" : "Show closed"}
          </a>
        }
      >
        {cases.length ? (
          <ul className="grid gap-2">
            {cases.map((c) => (
              <li key={c.id}>
                <a
                  href={`/admin/trust/cases/${c.orderId}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2.5 hover:border-slate-400"
                >
                  <span>
                    <b className="text-sm">
                      {c.order.reference} · {c.store.name}
                    </b>
                    <small className="block text-muted">
                      {c.reason} · opened {day(c.createdAt)}
                      {c.sellerFault ? " · seller at fault" : ""}
                    </small>
                  </span>
                  <span className={cn("rounded-lg px-2.5 py-1 text-xs font-bold", stageTone(c.stage))}>
                    {stageLabel(c.stage, "ADMIN")}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Nothing here.</p>
        )}
      </Box>
    );
  }

  if (tab === "refunds") {
    const orders = await db.order.findMany({
      where: { refundStatus: { not: null } },
      orderBy: { refundUpdatedAt: "desc" },
      take: 200,
      include: { store: { select: { name: true, country: true } } },
    });
    const L: Record<string, string> = {
      PROCESSING: "Processing (Paystack)",
      REFUNDED: "Refunded",
      FAILED: "Failed: follow up",
      SELLER_TO_REFUND: "Seller to refund",
      SELLER_SENT: "Seller says sent",
      DISPUTED: "Buyer says not received",
    };
    body = (
      <Box title="Refunds">
        {orders.length ? (
          <ul className="grid gap-2">
            {orders.map((o) => (
              <li
                key={o.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2.5"
              >
                <span>
                  <b className="text-sm">
                    {o.reference} · {o.store.name}
                  </b>
                  <small className="block text-muted">
                    {formatMoney(o.refundAmount ?? o.total, o.store.country as CountryCode)} ·{" "}
                    {o.paymentMethod === "PAYSTACK" ? "online" : "direct transfer"}
                    {o.refundNote ? ` · ${o.refundNote}` : ""}
                  </small>
                </span>
                <span
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs font-bold",
                    o.refundStatus === "REFUNDED"
                      ? "bg-emerald-100 text-emerald-900"
                      : o.refundStatus === "FAILED" || o.refundStatus === "DISPUTED"
                        ? "bg-red-100 text-red-900"
                        : "bg-amber-100 text-amber-900",
                  )}
                >
                  {L[o.refundStatus ?? ""] ?? o.refundStatus}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">No refunds yet.</p>
        )}
        <p className="mt-3 text-[13px] text-muted">
          Taking a refund from a seller’s future payouts and holding large orders need Paystack settlement
          controls, so they’re not available yet.
        </p>
      </Box>
    );
  }

  if (tab === "reviews") {
    const hidden = f === "hidden";
    const rows = await db.review.findMany({
      where: hidden ? { status: "HIDDEN" } : { OR: [{ flag: { not: null } }, { status: "PENDING" }] },
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { store: { select: { name: true } } },
    });
    body = (
      <Box
        title={hidden ? "Hidden reviews" : "Reviews to check"}
        right={
          <a
            className="text-sm font-semibold text-emerald-deep"
            href={hidden ? "?tab=reviews" : "?tab=reviews&f=hidden"}
          >
            {hidden ? "Show to check" : "Show hidden"}
          </a>
        }
      >
        {rows.length ? (
          <ul className="grid gap-2">
            {rows.map((r) => (
              <ModRow
                key={r.id}
                r={{
                  id: r.id,
                  store: r.store.name,
                  who: r.buyerName,
                  stars: r.rating,
                  text: r.body ?? "",
                  status: r.status,
                  flag: r.flag
                    ? `${r.flag === "AUTO" ? "Language filter" : r.flag === "SELLER" ? "Reported by seller" : "Reported by buyer"}${r.flagReason && r.flag !== "AUTO" ? `: ${r.flagReason}` : ""}`
                    : "",
                  hiddenReason: r.hiddenReason ?? "",
                }}
              />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Nothing to check.</p>
        )}
      </Box>
    );
  }

  if (tab === "rules") body = <RulesForm rules={await getRules()} />;

  if (tab === "trusted") {
    const overrides = await db.store.findMany({
      where: { trustedOverride: { not: null } },
      select: { name: true, slug: true, trustedOverride: true },
    });
    body = (
      <>
        <TrustedForm />
        <Box title="Manual overrides">
          {overrides.length ? (
            <ul className="grid gap-1 text-sm">
              {overrides.map((s) => (
                <li key={s.slug}>
                  <b>{s.name}</b> ({s.slug}): {s.trustedOverride ? "always Trusted" : "never Trusted"}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">None. Every badge is automatic.</p>
          )}
        </Box>
      </>
    );
  }

  if (tab === "data") {
    const rows = await db.dataRequest.findMany({
      where: { status: { in: f === "done" ? ["DONE"] : ["CONFIRMED"] } },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    body = (
      <Box
        title={f === "done" ? "Completed data requests" : "Data requests to handle"}
        right={
          <a
            className="text-sm font-semibold text-emerald-deep"
            href={f === "done" ? "?tab=data" : "?tab=data&f=done"}
          >
            {f === "done" ? "Show to handle" : "Show completed"}
          </a>
        }
      >
        {rows.length ? (
          <ul className="grid gap-2">
            {rows.map((r) => (
              <DataRow
                key={r.id}
                r={{
                  id: r.id,
                  ref: r.reference,
                  email: r.email,
                  role: r.role,
                  type: TYPES[r.type],
                  kind: r.type,
                  reason: r.reason ?? "",
                  date: day(r.confirmedAt ?? r.createdAt),
                  done: r.status === "DONE",
                  note: r.note ?? "",
                }}
              />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Nothing here.</p>
        )}
        <p className="mt-3 text-[13px] text-muted">
          Reply within 14 days. Deleting a buyer anonymises their orders (kept for tax records). Deleting a
          seller closes their stores and schedules the account for deletion in 30 days.
        </p>
      </Box>
    );
  }

  if (tab === "audit") {
    const logs = await db.auditLog.findMany({
      where: {
        OR: ["case.", "review.", "trust.", "risk.", "data.", "store."].map((p) => ({
          action: { startsWith: p },
        })),
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    const users = await db.user.findMany({
      where: { id: { in: logs.map((l) => l.userId).filter(Boolean) as string[] } },
      select: { id: true, email: true },
    });
    const who = new Map(users.map((u) => [u.id, u.email]));
    body = (
      <Box title="Audit log">
        <ul className="grid gap-1.5 text-sm">
          {logs.map((l) => {
            const m = (l.meta ?? {}) as { reason?: string };
            return (
              <li key={l.id} className="rounded-lg bg-sub px-3 py-2">
                <b>{l.action}</b> · {l.target}
                <small className="block text-muted">
                  {l.createdAt.toLocaleString("en-NG")} ·{" "}
                  {l.userId ? (who.get(l.userId) ?? "admin") : "system"}
                  {m.reason ? ` · ${m.reason}` : ""}
                </small>
              </li>
            );
          })}
        </ul>
      </Box>
    );
  }

  return (
    <>
      <PageTitle>Trust &amp; Safety</PageTitle>
      <nav className="mb-4 flex flex-wrap gap-2">
        {TABS.map(([v, l]) => (
          <a
            key={v}
            href={v ? `?tab=${v}` : "?"}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm font-semibold",
              tab === v ? "border-navy bg-navy text-white" : "border-line bg-surface",
            )}
          >
            {l}
            {v === "cases" && escalated ? ` (${escalated})` : ""}
            {v === "reviews" && flagged ? ` (${flagged})` : ""}
            {v === "data" && data ? ` (${data})` : ""}
          </a>
        ))}
      </nav>
      {body}
    </>
  );
}
