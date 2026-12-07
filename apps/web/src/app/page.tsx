import { formatMoney, PLANS } from "@sabicart/core";

/** Placeholder until the full marketing page lands in a later step. */
export default function Home() {
  return (
    <main className="min-h-dvh bg-navy text-white">
      <div className="mx-auto flex min-h-dvh max-w-5xl flex-col justify-center gap-6 px-6">
        <p className="text-sm font-semibold text-emerald">SabiCart by Sabi Hustle</p>
        <h1 className="max-w-3xl text-4xl font-extrabold leading-tight tracking-tight md:text-6xl">
          Turn your Instagram &amp; WhatsApp into a real online store in 5 minutes
        </h1>
        <p className="max-w-xl text-lg text-slate-300">
          Product links that open straight to checkout, delivery fees set once, and payments to your bank.
        </p>
        <div className="flex flex-wrap gap-3">
          <a
            href="/onboarding"
            className="rounded-button bg-emerald px-6 py-3 font-bold text-white transition hover:bg-emerald-hover"
          >
            Create free store
          </a>
          <span className="rounded-button border border-white/15 px-6 py-3 text-slate-300">
            Growth from {formatMoney(PLANS.GROWTH.monthly)}/month
          </span>
        </div>
      </div>
    </main>
  );
}
