import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDb } from "@/server/db";
import { checkOrderToken } from "@/server/orders/core";
import { ReviewForm } from "./review-form";

export const metadata: Metadata = { title: "Leave a review", robots: { index: false } };
export const dynamic = "force-dynamic";

/** www.kobacart.com/review/<order>?k=<token>: verified review after delivery. */
export default async function ReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ k?: string }>;
}) {
  const { id } = await params;
  const { k = "" } = await searchParams;
  if (!checkOrderToken(id, k)) notFound();
  const o = await getDb().order.findUnique({
    where: { id },
    include: { review: true, store: { select: { name: true } }, items: { take: 3 } },
  });
  if (!o) notFound();
  return (
    <main className="grid min-h-dvh content-start justify-items-center gap-4 bg-sub px-3 py-6 text-ink">
      <div className="w-full max-w-[520px]">
        <a href={`/track/${id}?k=${k}`} className="text-sm font-semibold text-muted">
          ← Back to your order
        </a>
      </div>
      <ReviewForm
        id={id}
        k={k}
        store={o.store.name}
        reference={o.reference}
        items={o.items.map((i) => i.name).join(", ")}
        state={o.review ? "done" : o.status === "DELIVERED" ? "new" : "early"}
      />
      <p className="text-xs text-muted">
        Only buyers with a delivered order can review · <a href="/legal#reviews">Review rules</a>
      </p>
    </main>
  );
}
