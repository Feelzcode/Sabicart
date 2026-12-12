import { redirect } from "next/navigation";
import { getDb } from "@/server/db";
import { getPrimaryStore, requireUser } from "@/server/session";
import { DashTop } from "./shell";
import { WaitlistButton } from "./waitlist-button";

/** A preview feature that isn't built yet: the preview's "Coming soon" box and a real waitlist. */
export async function SoonPage({
  path,
  feature,
  title,
  heading,
  text,
  children,
}: {
  path: string;
  feature: string;
  title: string;
  heading: string;
  text: string;
  children?: React.ReactNode;
}) {
  const user = await requireUser(path);
  const store = await getPrimaryStore(user.id);
  if (!store) redirect("/onboarding");
  const row = await getDb().siteSetting.findUnique({ where: { key: `waitlist.${feature}` } });
  const on = ((row?.value ?? []) as string[]).includes(store.id);
  return (
    <main className="grid grid-cols-[minmax(0,1fr)] gap-3.5">
      <DashTop title={title} />
      <section className="rounded-card border border-line bg-[linear-gradient(160deg,rgba(16,185,129,.1),var(--color-surface))] p-5">
        <span className="inline-block rounded-lg bg-emerald/12 px-2 py-[3px] text-[11px] font-extrabold tracking-[.02em] text-emerald-deep">
          Coming soon
        </span>
        <h2 className="mt-2 text-lg font-extrabold">{heading}</h2>
        <p className="m-0 text-muted">{text}</p>
        <WaitlistButton feature={feature} on={on} />
      </section>
      {children}
    </main>
  );
}
