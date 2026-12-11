import type { Metadata } from "next";
import { DataForm } from "./data-form";

export const metadata: Metadata = { title: "Your data", robots: { index: false } };

export default async function DataPage({
  searchParams,
}: {
  searchParams: Promise<{ as?: string; type?: string }>;
}) {
  const { as, type } = await searchParams;
  return (
    <main className="grid min-h-dvh content-start justify-items-center gap-4 bg-sub px-3 py-6 text-ink">
      <div className="w-full max-w-[520px]">
        <a href="/legal#rights" className="text-sm font-semibold text-muted">
          ← Privacy policy
        </a>
      </div>
      <DataForm
        role={as === "seller" ? "SELLER" : "BUYER"}
        type={type === "delete" ? "DELETE" : type === "copy" ? "EXPORT" : undefined}
      />
    </main>
  );
}
