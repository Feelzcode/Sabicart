import { getDb } from "@/server/db";
import { PageTitle, td, th } from "../ui";

export default async function Payouts() {
  const rows = await getDb().paymentSettings.findMany({
    where: { mode: "SABI_PAY" },
    take: 200,
    include: { store: { select: { id: true, name: true, payoutsHeld: true } } },
  });
  return (
    <>
      <PageTitle>Payouts</PageTitle>
      <p className="mb-4 max-w-3xl text-muted">
        Stores paid through SabiCart Pay. Paystack subaccounts, balances and payout schedules fill in when
        payments go live (step 5).
      </p>
      <section className="overflow-x-auto rounded-card border border-line bg-surface">
        <table className="w-full min-w-[620px] text-sm">
          <thead>
            <tr>
              <th className={th}>Store</th>
              <th className={th}>Payout bank</th>
              <th className={th}>Name check</th>
              <th className={th}>Paystack subaccount</th>
              <th className={th}>Schedule</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className={td}>
                  <a href={`/admin/stores/${r.store.id}`} className="font-bold hover:underline">
                    {r.store.name}
                  </a>
                </td>
                <td className={td}>
                  {r.bankName ?? "—"}
                  {r.accountNumber ? ` •••• ${r.accountNumber.slice(-4)}` : ""}
                  <small className="block text-muted">{r.accountName}</small>
                </td>
                <td className={td}>{r.bankVerifiedAt ? "✓ Matches name" : "Not checked"}</td>
                <td className={td}>
                  {r.subaccountCode ? (
                    <code className="rounded bg-sub px-1.5 py-0.5 text-xs">{r.subaccountCode}</code>
                  ) : (
                    <span className="text-muted">Not created yet</span>
                  )}
                </td>
                <td className={td}>{r.store.payoutsHeld ? "Held" : "—"}</td>
              </tr>
            ))}
            {!rows.length ? (
              <tr>
                <td colSpan={5} className={`${td} py-10 text-center text-muted`}>
                  No stores use SabiCart Pay yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>
    </>
  );
}
