import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { DashTop } from "@/app/dashboard/shell";
import { CaseScreen } from "@/components/case-screen";
import { caseView } from "@/server/cases";
import { getPrimaryStore, requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Problem" };

export default async function Problem({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/dashboard/problems/${id}`);
  const store = await getPrimaryStore(user.id);
  if (!store) redirect("/onboarding");
  const c = await caseView(id);
  if (!c || c.storeId !== store.id) notFound();
  return (
    <main className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <DashTop title="Orders" />
      <a href="/dashboard/orders?f=problems" className="text-sm font-semibold text-muted">
        ← Problems
      </a>
      <div className="max-w-3xl">
        <CaseScreen c={c} side="SELLER" />
      </div>
    </main>
  );
}
