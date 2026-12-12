import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProfileForm } from "@/app/account/profile-form";
import { DashTop } from "@/app/dashboard/shell";
import { signOut } from "@/app/login/actions";
import { btn } from "@/components/ui";
import { storeUrl } from "@/lib/store-url";
import { isAdminEmail } from "@/server/admin-emails";
import { getDb } from "@/server/db";
import { getPrimaryStore, requireUser } from "@/server/session";
import { WaitlistButton } from "../waitlist-button";
import { PoliciesPane } from "./policies/pane";
import { StoreForm } from "./store-form";
import { Card, ob4, Row, vok } from "./ui";

export const metadata: Metadata = { title: "Settings" };

const SETT = [
  ["profile", "Profile"],
  ["verify", "Verification"],
  ["policies", "Seller policies"],
  ["store", "Store details"],
  ["hours", "Opening hours"],
  ["billing", "Plan & billing"],
  ["notify", "Notifications"],
  ["team", "Team"],
  ["security", "Security"],
  ["account", "Account"],
] as const;

const CATS: Record<string, string> = {
  FASHION: "Fashion",
  FOOD: "Food",
  BEAUTY: "Beauty",
  GADGETS: "Gadgets",
  OTHER: "Other",
};

async function Soon({
  storeId,
  feature,
  title,
  text,
}: {
  storeId: string;
  feature: string;
  title: string;
  text: string;
}) {
  const row = await getDb().siteSetting.findUnique({ where: { key: `waitlist.${feature}` } });
  const on = ((row?.value ?? []) as string[]).includes(storeId);
  return (
    <section className="rounded-2xl border border-line bg-[linear-gradient(160deg,rgba(16,185,129,.1),var(--color-surface))] p-4 lg:p-5">
      <span className="inline-block rounded-lg bg-emerald/12 px-2 py-[3px] text-[11px] font-extrabold tracking-[.02em] text-emerald-deep">
        Coming soon
      </span>
      <h3 className="mt-2 text-lg font-extrabold">{title}</h3>
      <p className="m-0 text-sm text-muted">{text}</p>
      <WaitlistButton feature={feature} on={on} />
    </section>
  );
}

export default async function Settings({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const user = await requireUser("/dashboard/settings");
  const store = await getPrimaryStore(user.id);
  if (!store) redirect("/onboarding");
  const q = (await searchParams).t ?? "profile";
  const tab = SETT.some(([k]) => k === q) ? q : "profile";

  let pane: React.ReactNode = null;
  if (tab === "profile") {
    pane = (
      <ProfileForm
        firstName={user.firstName}
        lastName={user.lastName}
        phone={user.phone ?? ""}
        email={user.email}
        avatarUrl={user.avatarUrl}
        admin={isAdminEmail(user.email)}
      />
    );
  } else if (tab === "verify") {
    pane = (
      <Soon
        storeId={store.id}
        feature="verify"
        title="Verification"
        text="Check your bank account name, then your BVN or NIN, to earn the Identity verified badge and higher selling limits. We only keep the result and the last 4 digits."
      />
    );
  } else if (tab === "policies") {
    pane = <PoliciesPane userId={user.id} />;
  } else if (tab === "store") {
    const s = await getDb().store.findUniqueOrThrow({ where: { id: store.id } });
    pane = (
      <StoreForm
        name={s.name}
        host={storeUrl(s.slug).replace(/^https?:\/\/(www\.)?/, "")}
        category={CATS[s.category] ?? s.category}
        country={s.country}
        currency={s.currency}
        locked={Boolean(s.currencyLockedAt)}
        description={s.description ?? ""}
        supportEmail={s.supportEmail ?? ""}
        address={s.address ?? ""}
        returnPolicy={s.returnPolicy}
        returnPolicyText={s.returnPolicyText ?? ""}
        orderPrefix={s.orderPrefix}
        nextNumber={s.nextOrderNumber}
      />
    );
  } else if (tab === "hours") {
    pane = (
      <Soon
        storeId={store.id}
        feature="hours"
        title="Opening hours"
        text="Set the days and times you take orders, holidays and closed dates, and choose whether buyers can still order when you're closed."
      />
    );
  } else if (tab === "billing") {
    pane = (
      <Card title="Plan & billing" desc="Your plan, extras, saved card and receipts have their own page.">
        <a className={btn.primary} href="/dashboard/billing">
          Open Plan &amp; billing
        </a>
      </Card>
    );
  } else if (tab === "notify") {
    pane = (
      <>
        <Card title="Notifications" desc="How you hear about what happens in your store.">
          <Row first label="New orders, transfers to confirm and problems" hint={`By email to ${user.email}`}>
            <span className={vok}>✓ On</span>
          </Row>
          <Row label="Order emails to buyers" hint="Confirmation and updates, sent under your store name">
            <span className={vok}>✓ On</span>
          </Row>
        </Card>
        <Soon
          storeId={store.id}
          feature="notify"
          title="Choose each alert"
          text="Turn each alert on or off by email, push and WhatsApp, and get a weekly summary."
        />
      </>
    );
  } else if (tab === "team") {
    pane = (
      <Soon
        storeId={store.id}
        feature="team"
        title="Team"
        text="Invite staff to manage orders and products. Only the owner sees payouts, billing and payment settings."
      />
    );
  } else if (tab === "security") {
    pane = (
      <Card title="Login and security">
        <Row
          first
          label="Login code by email"
          hint={`A 6-digit code sent to ${user.email} each time you log in`}
        >
          <span className={vok}>✓ On</span>
        </Row>
        <Row label="This device" hint="Log out here when you use a shared phone or computer">
          <form action={signOut}>
            <button type="submit" className={ob4}>
              Log out
            </button>
          </form>
        </Row>
      </Card>
    );
  } else {
    pane = (
      <>
        <Card title="Your data">
          <Row first label="Get a copy of your data" hint="Your account, store, products and orders">
            <a className={ob4} href="/legal/data?as=seller&type=copy">
              Request a copy
            </a>
          </Row>
        </Card>
        <Card title="Log out">
          <Row first label="Log out of KobaCart" hint="You can log in again any time with an email code">
            <form action={signOut}>
              <button type="submit" className={ob4}>
                Log out
              </button>
            </form>
          </Row>
        </Card>
        <Card title="Danger zone" danger>
          <Row
            first
            label="Delete account permanently"
            hint="Removes your store, products and order history. This can't be undone."
          >
            <a
              className="inline-flex h-[42px] items-center rounded-xl bg-[#DC2626] px-3.5 text-sm font-bold text-white transition hover:bg-[#B91C1C]"
              href="/legal/data?as=seller&type=delete"
            >
              Delete account
            </a>
          </Row>
        </Card>
      </>
    );
  }

  return (
    <main className="grid grid-cols-[minmax(0,1fr)]">
      <DashTop title="Settings" />
      <div className="grid max-w-[1060px] items-start gap-3 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-[22px]">
        <nav
          aria-label="Settings sections"
          className="sticky top-0 z-10 -mx-0.5 flex gap-2 overflow-x-auto bg-canvas py-1.5 [scrollbar-width:none] lg:top-4 lg:grid lg:gap-0.5 lg:overflow-visible lg:bg-transparent lg:py-0"
        >
          {SETT.map(([k, n]) => (
            <a
              key={k}
              href={`/dashboard/settings?t=${k}`}
              aria-current={k === tab ? "page" : undefined}
              className="flex-none rounded-[20px] border border-line bg-surface px-3.5 py-2 text-[13.5px] font-semibold text-muted transition hover:bg-sub hover:text-ink aria-[current=page]:border-navy-line aria-[current=page]:bg-navy-select aria-[current=page]:text-ink lg:rounded-[10px] lg:border-0 lg:bg-transparent lg:px-3 lg:py-2.5 lg:text-[14.5px] lg:aria-[current=page]:shadow-[inset_0_0_0_1px_var(--color-navy-line)]"
            >
              {n}
            </a>
          ))}
        </nav>
        <div className="grid gap-3.5">{pane}</div>
      </div>
    </main>
  );
}
