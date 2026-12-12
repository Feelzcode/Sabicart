import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DashTop } from "@/app/dashboard/shell";
import { getDb } from "@/server/db";
import { getPrimaryStore, requireUser } from "@/server/session";
import { ReviewList } from "./review-list";

export const metadata: Metadata = { title: "Reviews" };

export default async function Reviews() {
  const user = await requireUser("/dashboard/reviews");
  const store = await getPrimaryStore(user.id);
  if (!store) redirect("/onboarding");
  const reviews = await getDb().review.findMany({
    where: { storeId: store.id },
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { order: { select: { reference: true } } },
  });
  return (
    <main className="grid grid-cols-[minmax(0,1fr)]">
      <DashTop title="Reviews" />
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
          order: r.order.reference,
          reply: r.reply ?? "",
          status: r.status,
          reported: r.flag === "SELLER",
          autoFlag: r.flag === "AUTO",
          hiddenReason: r.hiddenReason ?? "",
          date: r.createdAt.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" }),
        }))}
      />
    </main>
  );
}
