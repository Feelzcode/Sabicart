import { notFound } from "next/navigation";
import { CaseScreen } from "@/components/case-screen";
import { caseView } from "@/server/cases";
import { getDb } from "@/server/db";
import { trustStats } from "@/server/trust";
import { Box } from "../../../ui";
import { DecisionPanel } from "../../ui";

export default async function AdminCase({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await caseView(id);
  if (!c) notFound();
  const [t, past] = await Promise.all([
    trustStats(c.storeId),
    getDb().case.count({ where: { storeId: c.storeId, sellerFault: true } }),
  ]);
  const open = ["OPEN", "OFFERED", "DECLINED", "ESCALATED"].includes(c.stage);
  return (
    <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
      <div className="grid content-start gap-4">
        <a href="/admin/trust?tab=cases" className="text-sm font-semibold text-muted">
          ← All cases
        </a>
        <CaseScreen c={c} side="ADMIN" />
      </div>
      <div className="grid content-start gap-4">
        <Box title="Evidence">
          {c.evidence.length ? (
            <ul className="grid gap-3">
              {c.evidence.map((e) => (
                <li
                  key={`${e.from}-${e.note.slice(0, 40)}-${e.files.join(",")}`}
                  className="grid gap-1 rounded-xl bg-sub p-3 text-sm"
                >
                  <b>From the {e.from === "BUYER" ? "buyer" : "seller"}</b>
                  <p className="whitespace-pre-wrap">{e.note}</p>
                  {e.rider || e.phone ? (
                    <small className="text-muted">
                      Rider: {e.rider ?? "–"} · {e.phone ?? "–"}
                    </small>
                  ) : null}
                  {e.files.length ? (
                    <div className="flex flex-wrap gap-2">
                      {e.files.map((u) => (
                        <a key={u} href={u} target="_blank" rel="noreferrer">
                          {/* biome-ignore lint/performance/noImgElement: evidence */}
                          <img
                            src={u}
                            alt="Evidence"
                            className="size-20 rounded-lg border border-line object-cover"
                          />
                        </a>
                      ))}
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No evidence sent yet.</p>
          )}
        </Box>
        <Box title="The store">
          <p className="text-sm">
            <b>{c.store}</b> · {t.orders} completed orders in the window · {t.reviews} reviews
            {t.rating ? ` · ${t.rating}★` : ""} · {past} past seller-fault case{past === 1 ? "" : "s"}
          </p>
          <a
            className="mt-2 inline-block text-sm font-semibold text-emerald-deep"
            href={`/admin/stores/${c.storeId}`}
          >
            Open store →
          </a>
        </Box>
        {open ? <DecisionPanel orderId={c.orderId} total={c.totalText} online={c.online} /> : null}
      </div>
    </div>
  );
}
