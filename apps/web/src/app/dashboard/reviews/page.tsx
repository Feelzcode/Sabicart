import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getDb } from "@/server/db";
import { getPrimaryStore, requireUser } from "@/server/session";
import { getRules, trustStats } from "@/server/trust";
import { ReviewList } from "./review-list";

export const metadata: Metadata = { title: "Reviews & trust" };

export default async function Reviews() {
  const user = await requireUser("/dashboard/reviews");
  const store = await getPrimaryStore(user.id);
  if (!store) redirect("/onboarding");
  const rules = await getRules();
  const [t, reviews] = await Promise.all([
    trustStats(store.id, rules),
    getDb().review.findMany({ where: { storeId: store.id }, orderBy: { createdAt: "desc" }, take: 100 }),
  ]);
  return (
    <main className="mx-auto grid max-w-4xl gap-4 p-5 sm:p-8">
      <header>
        <h1 className="text-[28px] font-extrabold tracking-tight sm:text-3xl">Reviews &amp; trust</h1>
        <p className="text-muted">Only buyers with a delivered order can review you.</p>
      </header>
      <section className="grid gap-3 rounded-card border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold">Trusted seller</h2>
          <span
            className={
              t.trusted
                ? "rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-900"
                : "rounded-lg bg-slate-200 px-2.5 py-1 text-xs font-bold text-slate-800"
            }
          >
            {t.trusted ? "You’re a Trusted seller" : "Not yet"}
          </span>
        </div>
        <p className="text-sm text-muted">
          Earned from how you serve buyers over the last {rules.trusted.days} days, checked automatically.
          It’s separate from identity verification. Only complaints KobaCart finds were the seller’s fault
          count.
        </p>
        <ul className="grid gap-1.5">
          {t.checks.map((c) => (
            <li
              key={c.label}
              className="flex items-center justify-between gap-2 rounded-lg bg-sub px-3 py-2 text-sm"
            >
              <span>
                <b className={c.ok ? "text-emerald-700" : "text-slate-400"}>{c.ok ? "✓" : "○"}</b> {c.label}
              </span>
              <span className="text-muted">{c.value}</span>
            </li>
          ))}
        </ul>
        {t.override !== null ? (
          <p className="text-[13px] text-muted">KobaCart has set this badge manually after a review.</p>
        ) : null}
      </section>
      <ReviewList
        reviews={reviews.map((r) => ({
          id: r.id,
          who: r.buyerName,
          stars: r.rating,
          seller: r.sellerRating,
          delivery: r.deliveryRating,
          text: r.body ?? "",
          photo: r.photoUrl,
          product: r.productName ?? "",
          reply: r.reply ?? "",
          status: r.status,
          reported: r.flag === "SELLER",
          hiddenReason: r.hiddenReason ?? "",
          date: r.createdAt.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" }),
        }))}
      />
    </main>
  );
}
