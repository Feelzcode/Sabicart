import { POLICY_VERSION, sellerPolicies } from "@/lib/legal";
import { getDb } from "@/server/db";
import { getRules } from "@/server/trust";
import { Card } from "../ui";
import { AgreeButton } from "./agree";

/** Seller policies, as a Settings section. */
export async function PoliciesPane({ userId }: { userId: string }) {
  const [u, rules] = await Promise.all([
    getDb().user.findUniqueOrThrow({
      where: { id: userId },
      select: { policyAcceptedAt: true, policyVersion: true },
    }),
    getRules(),
  ]);
  const current = u.policyAcceptedAt && u.policyVersion === POLICY_VERSION;
  return (
    <>
      <Card
        title="Seller policies"
        desc={
          <>
            The rules every KobaCart store follows. Part of the{" "}
            <a className="text-emerald" href="/legal">
              privacy policy and seller terms
            </a>
            .
          </>
        }
      >
        <div className="grid gap-3 text-[15px] leading-relaxed">{sellerPolicies(rules.reportDays)}</div>
      </Card>
      {current ? (
        <p className="text-sm text-muted">
          ✓ You agreed on{" "}
          {u.policyAcceptedAt?.toLocaleDateString("en-NG", {
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
          . We keep a record of when you agreed.{" "}
          <a className="font-semibold text-emerald-deep" href="/legal#seller" target="_blank" rel="noopener">
            Open a printable copy
          </a>
        </p>
      ) : (
        <AgreeButton updated={Boolean(u.policyAcceptedAt)} />
      )}
    </>
  );
}
