import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getDb } from "@/server/db";
import { planOfOwner } from "@/server/payments";
import { listBanks, paystackEnabled } from "@/server/paystack";
import { getPrimaryStore, requireUser } from "@/server/session";
import { PaymentsForm } from "./payments-form";

export const metadata: Metadata = { title: "Payments" };

export default async function Payments() {
  const user = await requireUser("/dashboard/settings/payments");
  const store = await getPrimaryStore(user.id);
  if (!store) redirect("/onboarding");
  const [ps, plan, banks] = await Promise.all([
    getDb().paymentSettings.findUnique({ where: { storeId: store.id } }),
    planOfOwner(store.ownerId),
    listBanks(store.country),
  ]);
  const mb =
    (ps?.manualBank as { bankName?: string; accountNumber?: string; accountName?: string } | null) ?? null;
  const app = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return (
    <main className="mx-auto grid max-w-3xl gap-4 p-5 sm:p-8">
      <a href="/dashboard/settings" className="text-sm font-semibold text-muted">
        ← Settings
      </a>
      <h1 className="text-[28px] font-extrabold tracking-tight sm:text-3xl">Payments</h1>
      <PaymentsForm
        plan={plan}
        country={store.country}
        banks={banks}
        canLookup={paystackEnabled() && (store.country === "NG" || store.country === "GH")}
        webhook={`${app}/api/paystack/webhook/${store.id}`}
        initial={{
          online: ps?.onlineEnabled ?? false,
          route: ps?.mode === "OWN_PAYSTACK" ? "OWN_PAYSTACK" : "SABI_PAY",
          payout:
            ps?.bankCode && ps.accountNumber
              ? { code: ps.bankCode, name: ps.bankName ?? "", accountNumber: ps.accountNumber }
              : null,
          payoutName: ps?.accountName ?? "",
          publicKey: ps?.paystackPublicKey ?? "",
          hasSecret: Boolean(ps?.paystackSecretEnc),
          transfer: ps?.transferEnabled ?? false,
          transferBank: mb?.accountNumber
            ? { code: "", name: mb.bankName ?? "", accountNumber: mb.accountNumber }
            : null,
          transferName: mb?.accountName ?? "",
          same: Boolean(mb?.accountNumber && ps?.accountNumber && mb.accountNumber === ps.accountNumber),
          first: ps?.showFirst === "TRANSFER" ? "TRANSFER" : "ONLINE",
        }}
      />
    </main>
  );
}
