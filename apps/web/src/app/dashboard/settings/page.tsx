import type { Metadata } from "next";

export const metadata: Metadata = { title: "Settings" };

const ITEMS = [
  [
    "/account",
    "Your profile",
    "Your name, phone and profile photo. Your name must match your payout bank account.",
    true,
  ],
  [
    "/dashboard/settings/payments",
    "Payments",
    "How buyers pay you: online with Paystack, direct bank transfer, or both.",
    true,
  ],
  [
    "/dashboard/customise",
    "Customise store",
    "Template, name, logo, tagline, colours, fonts, banner, trust details and social links.",
    true,
  ],
  [
    "/dashboard/delivery",
    "Delivery & pickup",
    "Delivery options, how buyers pay for delivery, pickup and free-delivery amount.",
    true,
  ],
  [
    "/dashboard/billing",
    "Plan & billing",
    "Your plan, extras like +20 products, saved card and receipts.",
    true,
  ],
  ["/dashboard/domains", "Domains", "Your KobaCart link and your own domain.", true],
  [
    "/dashboard/reviews",
    "Reviews & trust",
    "Reply to reviews and see how close you are to the Trusted seller badge.",
    true,
  ],
  ["/dashboard/settings/policies", "Seller policies", "The rules every KobaCart store follows.", true],
  ["", "Verification", "Bank name check, BVN, ID and business documents for higher selling limits.", false],
] as const;

export default function Settings() {
  return (
    <main className="mx-auto grid max-w-3xl gap-4 p-5 sm:p-8">
      <h1 className="text-[28px] font-extrabold tracking-tight sm:text-3xl">Settings</h1>
      <div className="grid gap-3">
        {ITEMS.map(([href, t, d, live]) =>
          live ? (
            <a
              key={t}
              href={href}
              className="flex items-center justify-between gap-4 rounded-card border border-line bg-surface p-5 transition hover:border-slate-400"
            >
              <span>
                <b className="block">{t}</b>
                <small className="text-sm text-muted">{d}</small>
              </span>
              <span aria-hidden className="text-xl text-muted">
                ›
              </span>
            </a>
          ) : (
            <div
              key={t}
              className="flex items-center justify-between gap-4 rounded-card border border-line bg-surface p-5 opacity-70"
            >
              <span>
                <b className="block">{t}</b>
                <small className="text-sm text-muted">{d}</small>
              </span>
              <span className="rounded-full bg-navy-select px-2.5 py-1 text-xs font-bold">Soon</span>
            </div>
          ),
        )}
      </div>
      <p className="text-sm text-muted">
        <a className="font-semibold text-emerald-deep" href="/legal/data?as=seller&type=copy">
          Get a copy of your data
        </a>{" "}
        ·{" "}
        <a className="font-semibold text-red-700" href="/legal/data?as=seller&type=delete">
          Delete my account
        </a>
      </p>
    </main>
  );
}
