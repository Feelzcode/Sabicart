import type { Metadata } from "next";
import { LEGAL_UPDATED, legalSections } from "@/lib/legal";
import { getRules } from "@/server/trust";

export const metadata: Metadata = { title: "Privacy policy and seller terms" };
export const revalidate = 3600;

export default async function Legal() {
  const { reportDays } = await getRules();
  const S = legalSections(reportDays);
  return (
    <div className="min-h-dvh bg-sub text-ink">
      <header className="border-b border-line bg-surface px-5 py-4">
        <a href="/" className="text-lg font-extrabold tracking-tight">
          KobaCart
        </a>
      </header>
      <main className="mx-auto grid max-w-5xl gap-6 p-5 sm:p-8 lg:grid-cols-[230px_1fr]">
        <nav className="grid content-start gap-1 text-sm lg:sticky lg:top-6" aria-label="Contents">
          <b className="mb-1">Contents</b>
          {S.map(([k, t], i) => (
            <a
              key={k}
              href={`#${k}`}
              className="rounded-lg px-2 py-1 text-muted hover:bg-surface hover:text-ink"
            >
              {i + 1}. {t}
            </a>
          ))}
        </nav>
        <article className="grid gap-5 rounded-card border border-line bg-surface p-5 sm:p-8 [&_a]:font-semibold [&_a]:text-emerald-deep [&_p]:leading-relaxed">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Privacy policy and seller terms
            </h1>
            <p className="text-sm text-muted">
              Updated {LEGAL_UPDATED} · operated by AdharaEdu Tech Solutions Limited
            </p>
          </div>
          {S.map(([k, t, body], i) => (
            <section key={k} id={k} className="grid scroll-mt-6 gap-2">
              <h2 className="text-lg font-extrabold">
                {i + 1}. {t}
              </h2>
              {body}
            </section>
          ))}
        </article>
      </main>
    </div>
  );
}
