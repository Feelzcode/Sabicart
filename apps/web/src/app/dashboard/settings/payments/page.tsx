import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DashTop } from "@/app/dashboard/shell";
import { storeUrl } from "@/lib/store-url";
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
  const online = ps?.onlineEnabled ?? false;
  const app = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return (
    <main className="grid grid-cols-[minmax(0,1fr)]">
      <DashTop title="Payments" />
      <div className="grid items-start gap-3.5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <PaymentsForm
          storeUrl={storeUrl(store.slug)}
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
        <aside className="grid gap-3 rounded-2xl border border-line bg-surface p-4 lg:p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-extrabold">Payouts</h3>
            {online && !user.avatarUrl ? (
              <span className="rounded-lg bg-[#FEF3C7] px-2 py-[3px] text-[11.5px] font-bold text-[#92400E]">
                Photo needed
              </span>
            ) : null}
          </div>
          {online && !user.avatarUrl ? (
            <div className="rounded-xl border border-[#FCD34D] bg-[#FFFBEB] p-3 text-[13.5px] text-[#78350F]">
              <b className="block">Add a profile photo to get paid</b>
              Your store and orders work as normal. Add a clear photo of your face before your first payout.{" "}
              <a className="font-bold underline" href="/dashboard/settings?t=profile">
                Add photo
              </a>
            </div>
          ) : null}
          <div className="rounded-xl bg-navy-select p-3.5">
            <small className="text-[12.5px] font-semibold text-muted">
              {online ? "Online payments are paid out to" : "Online payments"}
            </small>
            <b className="mt-0.5 block text-[15px]">
              {!online
                ? "Off"
                : ps?.mode === "OWN_PAYSTACK"
                  ? "Your own Paystack account"
                  : ps?.accountNumber
                    ? `${ps.bankName ?? "Your bank"} (•••• ${ps.accountNumber.slice(-4)})`
                    : "No payout account yet"}
            </b>
          </div>
          {ps?.transferEnabled && mb?.accountNumber ? (
            <div className="rounded-xl bg-sub p-3.5">
              <small className="text-[12.5px] font-semibold text-muted">Buyers transfer to</small>
              <b className="mt-0.5 block text-[15px]">
                {mb.bankName ?? "Your bank"} (•••• {mb.accountNumber.slice(-4)})
              </b>
            </div>
          ) : null}
          <p className="text-[13px] text-muted">
            ⓘ Paystack pays online payments into your bank on its settlement schedule. Direct transfers go
            straight to your account. KobaCart never holds your money.
          </p>
        </aside>
      </div>
    </main>
  );
}
