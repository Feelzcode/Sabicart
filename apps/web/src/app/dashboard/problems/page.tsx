import { cn } from "@sabicart/ui";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { stageLabel, stageTone } from "@/lib/case-stage";
import { getDb } from "@/server/db";
import { getPrimaryStore, requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Problems" };

/** Buyer reports on this store's orders. The seller gets the chance to fix them first. */
export default async function Problems({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const user = await requireUser("/dashboard/problems");
  const store = await getPrimaryStore(user.id);
  if (!store) redirect("/onboarding");
  const { f } = await searchParams;
  const closed = f === "closed";
  const cases = await getDb().case.findMany({
    where: {
      storeId: store.id,
      stage: closed
        ? { notIn: ["OPEN", "OFFERED", "DECLINED", "ESCALATED"] }
        : { in: ["OPEN", "OFFERED", "DECLINED", "ESCALATED"] },
    },
    orderBy: { updatedAt: "desc" },
    take: 100,
    include: { order: { select: { reference: true, customer: { select: { name: true } } } } },
  });
  return (
    <main className="mx-auto grid max-w-4xl gap-4 p-5 sm:p-8">
      <header>
        <h1 className="text-[28px] font-extrabold tracking-tight sm:text-3xl">Problems</h1>
        <p className="text-muted">
          When a buyer reports a problem, you get the chance to fix it first. If you can’t agree, either of
          you can ask KobaCart to step in.
        </p>
      </header>
      <div className="flex gap-2">
        {[
          ["", "Open"],
          ["closed", "Closed"],
        ].map(([v, l]) => (
          <a
            key={v}
            href={v ? `?f=${v}` : "?"}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm font-semibold",
              (f ?? "") === v ? "border-navy bg-navy-select" : "border-line",
            )}
          >
            {l}
          </a>
        ))}
      </div>
      {cases.length ? (
        <ul className="grid gap-2">
          {cases.map((c) => (
            <li key={c.id}>
              <a
                href={`/dashboard/problems/${c.orderId}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-line bg-surface p-4 hover:bg-sub"
              >
                <span>
                  <b>{c.order.reference}</b> · {c.order.customer.name}
                  <small className="block text-muted">
                    {c.reason} · {c.createdAt.toLocaleDateString("en-NG", { day: "numeric", month: "short" })}
                  </small>
                </span>
                <span className={cn("rounded-lg px-2.5 py-1 text-xs font-bold", stageTone(c.stage))}>
                  {stageLabel(c.stage, "SELLER")}
                </span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-card border border-line bg-surface p-6 text-center text-muted">
          {closed ? "No closed problems yet." : "No open problems. Nice."}
        </p>
      )}
    </main>
  );
}
