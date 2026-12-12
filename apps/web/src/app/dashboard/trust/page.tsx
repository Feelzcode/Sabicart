import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DashTop } from "@/app/dashboard/shell";
import { POLICY_VERSION } from "@/lib/legal";
import { getDb } from "@/server/db";
import { getPrimaryStore, requireUser } from "@/server/session";
import { getRules, trustStats } from "@/server/trust";

export const metadata: Metadata = { title: "Trust & badges" };

const ob4 =
  "inline-flex h-[42px] items-center justify-center self-start rounded-xl border-[1.5px] border-line bg-surface px-3.5 text-sm font-bold text-ink transition hover:border-ink";
const card = "rounded-2xl border border-line bg-surface p-4 lg:p-5";
const tile = "grid content-start gap-1 rounded-[14px] border border-line bg-sub p-3.5";

export default async function Trust() {
  const user = await requireUser("/dashboard/trust");
  const store = await getPrimaryStore(user.id);
  if (!store) redirect("/onboarding");
  const rules = await getRules();
  const [t, me] = await Promise.all([
    trustStats(store.id, rules),
    getDb().user.findUnique({
      where: { id: user.id },
      select: { phone: true, phoneVerifiedAt: true, policyAcceptedAt: true, policyVersion: true },
    }),
  ]);
  const agreed = me?.policyAcceptedAt && me.policyVersion === POLICY_VERSION ? me.policyAcceptedAt : null;
  const fmt = (d: Date) => d.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
  return (
    <main className="grid grid-cols-[minmax(0,1fr)]">
      <DashTop title="Trust &amp; badges" />
      <div className="grid gap-4">
        <section className={card}>
          <h3 className="text-lg font-extrabold">Your badges</h3>
          <p className="mt-1.5 mb-4 text-sm text-muted">
            Buyers see these on your store. Identity checks show who you are. Trusted seller shows how you
            serve buyers. They&apos;re earned separately.
          </p>
          <div className="grid gap-2.5 min-[761px]:grid-cols-3">
            <div className={tile}>
              <i className="text-[22px] not-italic">🪪</i>
              <b>Identity verified</b>
              <small className="text-[13px] text-muted">
                Bank name, BVN or NIN checks are coming soon. We&apos;ll tell you when you can verify.
              </small>
            </div>
            <div className={`${tile} ${t.trusted ? "border-[#F59E0B] bg-[rgba(245,158,11,.08)]" : ""}`}>
              <i className="text-[22px] not-italic">★</i>
              <b>Trusted seller</b>
              <small className="text-[13px] text-muted">
                {t.trusted ? "Shown on your store" : "Earned from your track record"}
              </small>
            </div>
            <div className={`${tile} ${t.unresolved ? "border-[#F59E0B]" : ""}`}>
              <i className="text-[22px] not-italic">🔎</i>
              <b>{t.unresolved ? "Under review" : "No review open"}</b>
              <small className="text-[13px] text-muted">
                {t.unresolved
                  ? `KobaCart is checking ${t.unresolved} case${t.unresolved === 1 ? "" : "s"} on your store`
                  : "Nothing for you to do"}
              </small>
            </div>
          </div>
        </section>
        <section className={card}>
          <h3 className="text-lg font-extrabold">Trusted seller</h3>
          <p className="mt-1.5 mb-4 text-sm text-muted">
            Checked automatically when an order completes, a review arrives or a case closes. Based on the
            last {rules.trusted.days} days.
          </p>
          <ul className="grid gap-2">
            {t.checks.map((c) => (
              <li key={c.label} className="flex items-center gap-2.5 text-[14.5px]">
                <i
                  className={`grid size-6 flex-none place-items-center rounded-full text-[13px] not-italic ${c.ok ? "bg-emerald/15 text-[#047857]" : "bg-sub text-muted"}`}
                >
                  {c.ok ? "✓" : "○"}
                </i>
                <span className="flex-1">{c.label}</span>
                <em className="text-right text-[13px] not-italic text-muted">{c.value}</em>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex gap-2 rounded-xl bg-[#FFF7E6] px-3 py-[11px] text-[13.5px] text-[#1F2937]">
            ℹ️{" "}
            <span>
              Only complaints KobaCart finds were your fault count. Reports that turn out to be courier delays
              or the buyer&apos;s mistake don&apos;t.
            </span>
          </div>
          {t.override !== null ? (
            <p className="mt-2 text-[13px] text-muted">
              KobaCart has set this badge manually after a review.
            </p>
          ) : null}
        </section>
        <section className={card}>
          <h3 className="text-lg font-extrabold">Phone and policies</h3>
          <div className="mt-1.5 flex items-center justify-between gap-4 py-3.5 max-lg:flex-col max-lg:items-start max-lg:gap-2.5">
            <div>
              <b className="block text-[14.5px]">Phone number</b>
              <small className="text-[13px] text-muted">{me?.phone ?? "Not added yet"}</small>
            </div>
            {me?.phoneVerifiedAt ? (
              <span className="rounded-[10px] bg-emerald/12 px-2.5 py-[5px] text-[12.5px] font-bold text-[#047857]">
                ✓ Verified
              </span>
            ) : (
              <a className={ob4} href="/dashboard/settings?t=profile">
                {me?.phone ? "Verify" : "Add phone"}
              </a>
            )}
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-line py-3.5 max-lg:flex-col max-lg:items-start max-lg:gap-2.5">
            <div>
              <b className="block text-[14.5px]">Seller policies</b>
              <small className="text-[13px] text-muted">
                {agreed ? `Agreed ${fmt(agreed)}` : "Not agreed yet"}
              </small>
            </div>
            <a className={ob4} href="/dashboard/settings?t=policies">
              {agreed ? "View" : "Review and agree"}
            </a>
          </div>
        </section>
      </div>
    </main>
  );
}
