import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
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
    <main className="mx-auto grid max-w-3xl gap-3 p-5 sm:p-8">
      <a href="/dashboard/problems" className="text-sm font-semibold text-muted">
        ← All problems
      </a>
      <CaseScreen c={c} side="SELLER" />
    </main>
  );
}
