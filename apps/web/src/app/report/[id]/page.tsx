import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CaseScreen } from "@/components/case-screen";
import { caseView } from "@/server/cases";
import { checkOrderToken } from "@/server/orders/core";

export const metadata: Metadata = { title: "Your report", robots: { index: false } };
export const dynamic = "force-dynamic";

/** www.kobacart.com/report/<order>?k=<token>: the buyer follows their report. */
export default async function ReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ k?: string }>;
}) {
  const { id } = await params;
  const { k = "" } = await searchParams;
  if (!checkOrderToken(id, k)) notFound();
  const c = await caseView(id);
  if (!c) notFound();
  return (
    <main className="grid min-h-dvh content-start justify-items-center gap-4 bg-sub px-3 py-6 text-ink">
      <div className="w-full max-w-[620px]">
        <a href={`/track/${id}?k=${k}`} className="text-sm font-semibold text-muted">
          ← Back to your order
        </a>
      </div>
      <CaseScreen c={c} side="BUYER" k={k} />
      <p className="text-xs text-muted">
        Secure page by KobaCart · <a href="/legal">Privacy &amp; terms</a>
      </p>
    </main>
  );
}
