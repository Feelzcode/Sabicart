import type { Metadata } from "next";
import { FindForm } from "./ui";

export const metadata: Metadata = { title: "Track your order", robots: { index: false } };

export default function Track() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-2 p-5">
      <section className="rounded-card border border-line bg-surface p-6 text-center">
        <span className="text-3xl" aria-hidden>
          📦
        </span>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight">Track your order</h1>
        <p className="mt-1 text-sm text-muted">
          Enter your order number from the email or checkout screen, and the last 4 digits of the phone you
          used.
        </p>
        <FindForm />
      </section>
      <p className="text-center text-xs text-muted">Powered by KobaCart</p>
    </main>
  );
}
