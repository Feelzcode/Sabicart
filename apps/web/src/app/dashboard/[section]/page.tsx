import { notFound } from "next/navigation";
import { Card } from "@/components/ui";

const SOON: Record<string, [string, string]> = {
  orders: [
    "Orders",
    "Paid orders, bank-transfer receipts, the ship sheet and buyer tracking arrive in the next updates.",
  ],
  products: ["Products", "Add photos, prices and options (size, shade, colour…) in the next update."],
  settings: [
    "Settings",
    "Profile, store details, opening hours, plan and verification arrive in a later update.",
  ],
};

export default async function Section({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const s = SOON[section];
  if (!s) notFound();
  return (
    <main className="mx-auto grid max-w-5xl gap-5 p-5 sm:p-8">
      <h1 className="text-[28px] font-extrabold tracking-tight sm:text-3xl">{s[0]}</h1>
      <Card>
        <span className="inline-block rounded-full bg-navy-select px-3 py-1 text-xs font-bold">
          Coming next
        </span>
        <p className="mt-3 text-muted">{s[1]}</p>
      </Card>
    </main>
  );
}
