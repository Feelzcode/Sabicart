import type { ReactNode } from "react";

/** Bump when the seller policies change; sellers agree again on their next visit to Settings. */
export const POLICY_VERSION = "2026-12-11";
export const LEGAL_UPDATED = "11 December 2026";

export function sellerPolicies(reportDays: number): ReactNode {
  return (
    <>
      <p>
        <b>What you can’t sell:</b> counterfeit goods, prescription drugs, weapons, illegal or hazardous
        items, and financial products without a licence.
      </p>
      <p>
        <b>Orders:</b> ship within the time you show buyers, keep tracking details up to date, and reply to
        buyer messages.
      </p>
      <p>
        <b>Reports and refunds:</b> buyers can report a problem up to {reportDays} days after delivery. Work
        with the buyer first; if you can’t agree, KobaCart reviews both sides and decides. Refunds for orders
        paid by direct transfer are sent by you.
      </p>
      <p>
        <b>Payments:</b> KobaCart Pay payouts follow your verification level. KobaCart may pause payouts for a
        store under investigation where our payment provider allows it.
      </p>
      <p>
        <b>Reviews:</b> you can’t delete or pay for reviews. Report a review that breaks the rules.
      </p>
      <p>
        <b>Suspension:</b> KobaCart can pause or close a store for fraud, prohibited items or repeated
        unresolved complaints, and will tell you why.
      </p>
    </>
  );
}

export function legalSections(reportDays: number): [string, string, ReactNode][] {
  return [
    [
      "about",
      "Who runs KobaCart",
      <p key="a">
        KobaCart (kobacart.com) is built and operated by <b>AdharaEdu Tech Solutions Limited</b>, RC 9430024,
        45 Bobume Street, Ugwuagor, Abakpa Nike, Enugu, Nigeria. Contact:{" "}
        <a href="mailto:support@kobacart.com">support@kobacart.com</a>.
      </p>,
    ],
    [
      "data",
      "What we collect",
      <>
        <p>
          <b>Sellers:</b> name, email, phone, store details, payout bank account, and the <b>result</b> of
          identity checks (we keep only the last 4 digits of a BVN or NIN, never the full number).
        </p>
        <p>
          <b>Buyers:</b> name, phone, email, delivery address and order history with the stores you buy from.
          Card details are handled by Paystack; we never see them.
        </p>
      </>,
    ],
    [
      "use",
      "How we use it",
      <p key="u">
        To run stores and checkout, send order updates, prevent fraud, handle reports and refunds, and meet
        legal duties. We don’t sell personal data.
      </p>,
    ],
    [
      "share",
      "Who we share it with",
      <p key="s">
        The store you buy from (to deliver your order), Paystack (payments), our email and hosting providers,
        identity-check providers (sellers only), and authorities when the law requires it.
      </p>,
    ],
    [
      "keep",
      "How long we keep it",
      <p key="k">
        Order and payment records are kept as long as Nigerian tax and financial rules require. Other personal
        data is deleted when you ask, or after a long period of inactivity.
      </p>,
    ],
    [
      "rights",
      "Your rights",
      <p key="r">
        You can ask for a copy of your data, ask us to correct it, or ask us to delete it, under the Nigeria
        Data Protection Act 2023. We reply within 14 days. <a href="/legal/data">Make a request</a>.
      </p>,
    ],
    ["seller", "Seller policies", sellerPolicies(reportDays)],
    [
      "buyers",
      "Buyer protection",
      <p key="b">
        Report a problem from your order link within {reportDays} days of delivery. The seller gets the chance
        to fix it first; KobaCart steps in if you can’t agree. Payments by direct transfer to a seller aren’t
        covered by KobaCart payment protection: KobaCart can’t see those transfers or refund them.
      </p>,
    ],
    [
      "reviews",
      "Review rules",
      <p key="rv">
        Only buyers with a delivered order can review it, once. Reviews must be honest and about that order.
        KobaCart hides reviews with abuse, personal details, spam or content unrelated to the order, and keeps
        a record of why. A negative review that is honest stays up. Sellers can reply publicly or report a
        review.
      </p>,
    ],
  ];
}
