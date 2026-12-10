"use client";

import {
  type Catalog,
  type FeatureState,
  type Interval,
  type PaidFeature,
  PLANS,
  type PlanId,
  productLimit,
} from "@sabicart/core";
import { cn } from "@sabicart/ui";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Checkout, type CheckoutOpt } from "@/components/checkout";
import type { Item } from "@/server/billing";
import { cardAction, changePlanAction } from "./actions";

type Sub = {
  interval: Interval;
  status: string;
  paidAmount: number;
  renews: string | null;
  grace: string | null;
  scheduled: PlanId | null;
  credit: number;
  card: { brand: string; last4: string; exp: string } | null;
  autoRenew: boolean;
  granted: boolean;
} | null;

const naira = (k: number) => `₦${Math.round(k / 100).toLocaleString("en-NG")}`;
const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
const ORDER: PlanId[] = ["STARTER", "GROWTH", "PRO"];
const FEATURES: Record<PlanId, string[]> = {
  STARTER: [
    "20 products",
    "3 delivery areas",
    "1 store",
    "Standard templates",
    "WhatsApp chat links for buyers",
    "2.5% per sale on KobaCart Pay",
  ],
  GROWTH: [
    "50 products",
    "8 delivery areas per store",
    "2 stores",
    "Growth templates included",
    "No “Powered by” badge",
    "Your own domain",
    "WhatsApp order alerts with message credits",
    "1.5% per sale on KobaCart Pay",
  ],
  PRO: [
    "100 products",
    "15 delivery areas per store",
    "5 stores and 5 staff accounts",
    "All templates, including Pro Luxury",
    "150 WhatsApp messages every month",
    "WhatsApp order updates to buyers",
    "Use your own Paystack (no KobaCart fee)",
    "0.5% per sale on KobaCart Pay",
  ],
};

export function BillingView(p: {
  justPaid: "paid" | "pending" | null;
  plan: PlanId;
  store: { name: string };
  sub: Sub;
  cat: Catalog;
  feat: Record<PaidFeature, FeatureState>;
  usage: {
    products: number;
    productCap: number;
    zones: number;
    zoneCap: number;
    stores: number;
    storeCap: number;
    wa: number;
    waMonthly: number;
  };
  extras: { slots: string | null; badgeUntil: string | null; domainSetup: boolean };
  legacy: boolean;
  owned: string[];
  history: { date: string; what: string[]; amount: number; status: string }[];
}) {
  const router = useRouter();
  const [interval, setInterval_] = useState<Interval>(p.sub?.interval ?? "MONTHLY");
  const [co, setCo] = useState<null | {
    title: string;
    items: Item[];
    note?: string;
    opts?: CheckoutOpt[];
    recurring?: boolean;
    done: string;
  }>(null);
  const [down, setDown] = useState<PlanId | null>(null);
  const [toast, setToast] = useState<string | null>(
    p.justPaid === "paid"
      ? "Payment confirmed. Thank you!"
      : p.justPaid === "pending"
        ? "Waiting for Paystack to confirm your payment. This page updates once it does."
        : null,
  );
  const [confirmRm, setConfirmRm] = useState(false);
  const [pending, start] = useTransition();
  const paid = p.plan !== "STARTER";
  const live = (k: PaidFeature) => p.feat[k] === "live";

  useEffect(() => {
    if (p.justPaid !== "paid") return;
    try {
      const next = sessionStorage.getItem("kc_after");
      if (next) {
        sessionStorage.removeItem("kc_after");
        router.push(next);
      }
    } catch {}
  }, [p.justPaid, router]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const domainOpt: CheckoutOpt[] =
    !p.extras.domainSetup && live("domain")
      ? [
          {
            key: "dom",
            label: "Custom domain",
            choices: [
              {
                id: "have",
                label: "I have one",
                note: "One-time setup to connect a domain you already own.",
                item: { kind: "DOMAIN_CONNECT" },
              },
              ...(live("domainNew")
                ? [
                    {
                      id: "new",
                      label: "Get me a new one",
                      note: `You’ll pick a name right after paying and see its price + ${naira(p.cat.domainNew)} setup.`,
                      item: null,
                    },
                  ]
                : []),
            ],
          },
        ]
      : [];

  const upgrade = (k: "GROWTH" | "PRO") =>
    setCo({
      title: `Upgrade to ${PLANS[k].name}`,
      items: [{ kind: "PLAN", plan: k, interval }],
      opts: domainOpt,
      recurring: true,
      note: `${PLANS[k].name} starts as soon as you pay. Credit for unused days can only be used on KobaCart plans.`,
      done: `You’re on ${PLANS[k].name} now`,
    });

  const over = (k: PlanId) => {
    const out: string[] = [];
    const cap = productLimit(k, { slots: Boolean(p.extras.slots), legacy: p.legacy });
    if (p.usage.products > cap)
      out.push(`${p.usage.products - cap} products will be unpublished (newest first). Nothing is deleted.`);
    const z = PLANS[k].maxDeliveryZones ?? 99;
    if (p.usage.zones > z) out.push(`${p.usage.zones - z} delivery areas will be switched off.`);
    if (p.usage.stores > PLANS[k].maxStores)
      out.push(`Only ${PLANS[k].maxStores} store can stay open. The newest ones are paused.`);
    return out;
  };

  const bar = (l: string, n: number, max: number, sub?: string) => (
    <div className="min-w-0 text-[13px]">
      <span className="block text-muted">{l}</span>
      <b className="my-0.5 block text-[14.5px]">
        {n} of {max} {sub ? <small className="font-semibold text-muted">{sub}</small> : null}
      </b>
      <i className="block h-1.5 overflow-hidden rounded-full bg-sub">
        <em
          className={cn("block h-full rounded-full", n > max ? "bg-amber-500" : "bg-ink")}
          style={{ width: `${Math.min(100, (n / Math.max(1, max)) * 100)}%` }}
        />
      </i>
    </div>
  );
  const box = (t: string, d: React.ReactNode, right: React.ReactNode, wide = false) => (
    <article
      className={cn(
        "flex min-w-0 flex-col justify-between gap-3 rounded-xl border border-line p-4",
        wide && "sm:col-span-2",
      )}
    >
      <div>
        <b className="block">{t}</b>
        <p className="mt-1 text-[13.5px] leading-relaxed text-muted">{d}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">{right}</div>
    </article>
  );
  const soon = (
    <span className="rounded-lg bg-sub px-2.5 py-1.5 text-[12.5px] font-bold text-muted">Coming soon</span>
  );
  const own = (t: string) => <span className="text-sm font-bold text-emerald-deep">✓ {t}</span>;
  const btn = "inline-flex h-10 items-center rounded-button px-4 text-sm font-bold";

  return (
    <main className="mx-auto grid w-full max-w-5xl grid-cols-[minmax(0,1fr)] gap-4 p-4 pb-28 sm:p-6">
      <div>
        <h1 className="text-[28px] font-extrabold tracking-tight sm:text-3xl">Plan &amp; billing</h1>
        <p className="text-sm text-muted">For {p.store.name} and your account.</p>
      </div>
      {p.sub?.grace && p.sub.status === "PAST_DUE" ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-amber-300 bg-amber-50 p-4 text-amber-900">
          <span>
            <b>We couldn’t renew your plan.</b> It keeps working until {day(p.sub.grace)}. Pay to keep it.
          </span>
          <button
            type="button"
            className={cn(btn, "bg-emerald text-white")}
            onClick={() => upgrade(p.plan as "GROWTH" | "PRO")}
          >
            Pay now
          </button>
        </div>
      ) : null}
      {p.sub?.scheduled && paid ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-amber-300 bg-amber-50 p-4 text-amber-900">
          <span>
            <b>
              You’re moving to {PLANS[p.sub.scheduled].name} on {day(p.sub.renews)}.
            </b>{" "}
            You keep {PLANS[p.plan].name} until then.
          </span>
          <button
            type="button"
            disabled={pending}
            className={cn(btn, "border border-amber-400 bg-white")}
            onClick={() =>
              start(async () => {
                await changePlanAction(null);
                setToast(`You’re staying on ${PLANS[p.plan].name}`);
                router.refresh();
              })
            }
          >
            Keep {PLANS[p.plan].name}
          </button>
        </div>
      ) : null}

      <section className="rounded-card border border-line bg-surface p-5">
        <h2 className="text-lg font-extrabold">Your plan</h2>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C9D6E8] bg-navy-select p-4">
          <div>
            <span className="rounded-lg border border-[#C9D6E8] bg-white px-2 py-0.5 text-xs font-semibold text-[#1E3A5F]">
              Current plan
            </span>
            <b className="mt-2 block text-2xl">{PLANS[p.plan].name}</b>
            <small className="text-sm text-muted">
              {!paid
                ? "Free. Upgrade any time."
                : p.sub?.granted
                  ? `Given by KobaCart until ${day(p.sub.renews)}`
                  : `${naira(p.sub?.paidAmount ?? 0)} ${p.sub?.interval === "YEARLY" ? "a year" : "a month"} · ${p.sub?.scheduled ? "Ends" : "Renews"} ${day(p.sub?.renews ?? null)}${!p.sub?.scheduled && p.sub?.autoRenew && p.sub.card ? ` on your card •••• ${p.sub.card.last4}` : ""}`}
            </small>
          </div>
          {paid && !p.sub?.scheduled ? (
            <button
              type="button"
              className={cn(btn, "border border-line bg-surface")}
              onClick={() => setDown("STARTER")}
            >
              Cancel plan
            </button>
          ) : null}
        </div>
        {p.sub?.credit ? (
          <p className="mt-3 text-sm text-muted">
            Plan credit: <b className="text-ink">{naira(p.sub.credit)}</b>. Used automatically on your next
            plan payment. It can’t be paid out as cash.
          </p>
        ) : null}
        <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-4">
          {bar(
            "Products",
            p.usage.products,
            p.usage.productCap,
            p.extras.slots
              ? "incl. +20 bought"
              : p.legacy && p.plan === "STARTER"
                ? "early-seller limit"
                : undefined,
          )}
          {bar("Delivery areas", p.usage.zones, p.usage.zoneCap)}
          {bar("Stores", p.usage.stores, p.usage.storeCap)}
          {p.plan === "PRO"
            ? bar(
                "WhatsApp credits",
                p.usage.wa,
                p.usage.wa + p.usage.waMonthly,
                `+ ${p.usage.waMonthly} free a month`,
              )
            : null}
        </div>
      </section>

      <section className="rounded-card border border-line bg-surface p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold">Plans</h2>
          <span className="inline-flex rounded-xl bg-sub p-1">
            {(["MONTHLY", "YEARLY"] as const).map((i) => (
              <button
                key={i}
                type="button"
                aria-pressed={interval === i}
                onClick={() => setInterval_(i)}
                className="rounded-lg px-3 py-1.5 text-sm font-semibold text-muted aria-pressed:bg-surface aria-pressed:text-ink aria-pressed:shadow"
              >
                {i === "MONTHLY" ? "Monthly" : "Yearly · 2 months free"}
              </button>
            ))}
          </span>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {ORDER.map((k) => {
            const cur = k === p.plan;
            const up = ORDER.indexOf(k) > ORDER.indexOf(p.plan);
            const sch = p.sub?.scheduled === k;
            return (
              <div
                key={k}
                className={cn(
                  "flex flex-col rounded-xl border p-4",
                  cur ? "border-ink bg-navy-select" : "border-line",
                )}
              >
                <b>{PLANS[k].name}</b>
                <div className="my-1 text-3xl font-extrabold tracking-tight">
                  {k === "STARTER" ? "Free" : naira(p.cat[k][interval])}
                  {k !== "STARTER" ? (
                    <small className="text-sm font-semibold text-muted">
                      /{interval === "YEARLY" ? "year" : "month"}
                    </small>
                  ) : null}
                </div>
                <ul className="mb-4 grid flex-1 content-start gap-1.5 text-[13.5px]">
                  {FEATURES[k].map((f) => (
                    <li key={f} className="flex gap-1.5">
                      <span className="text-emerald">✓</span>
                      {f}
                    </li>
                  ))}
                </ul>
                {cur ? (
                  <span className={cn(btn, "justify-center bg-sub text-muted")}>Current plan</span>
                ) : sch ? (
                  <span className={cn(btn, "justify-center bg-sub text-muted")}>
                    Starts {day(p.sub?.renews ?? null)}
                  </span>
                ) : up ? (
                  live("subs") ? (
                    <button
                      type="button"
                      className={cn(btn, "justify-center bg-emerald text-white")}
                      onClick={() => upgrade(k as "GROWTH" | "PRO")}
                    >
                      Upgrade to {PLANS[k].name}
                    </button>
                  ) : (
                    <span className={cn(btn, "justify-center bg-sub text-muted")}>Coming soon</span>
                  )
                ) : (
                  <button
                    type="button"
                    className={cn(btn, "justify-center border border-line")}
                    onClick={() => setDown(k)}
                  >
                    Move to {PLANS[k].name}
                  </button>
                )}
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-[13px] text-muted">
          Every plan can add <b>+20 products once</b> for {naira(p.cat.slots)}. Buyers paying you by bank
          transfer never cost you a KobaCart fee. Upgrading gives you credit for the days you haven’t used.
        </p>
      </section>

      <section className="rounded-card border border-line bg-surface p-5">
        <h2 className="text-lg font-extrabold">Extras for {p.store.name}</h2>
        <p className="mb-3 text-sm text-muted">
          One-off purchases. They stay with you when you change plans.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {p.feat.slots === "off"
            ? null
            : box(
                "+20 product slots",
                p.extras.slots
                  ? `Bought ${day(p.extras.slots)}. Belongs to ${p.store.name} only and stays if you change plans. It can’t be moved to another store.`
                  : `Room for 20 more products in ${p.store.name}. Each store can buy this once, ever. It stays with this store and can’t be moved to another one.`,
                p.extras.slots ? (
                  own("Yours")
                ) : live("slots") ? (
                  <>
                    <b className="text-lg">{naira(p.cat.slots)}</b>
                    <button
                      type="button"
                      className={cn(btn, "bg-emerald text-white")}
                      onClick={() =>
                        setCo({
                          title: "+20 product slots",
                          items: [{ kind: "SLOTS" }],
                          note: `One-time payment. Each store can buy this once, ever. The slots belong to ${p.store.name} only, stay through plan changes and can’t be moved to another store.`,
                          done: "20 more product slots added",
                        })
                      }
                    >
                      Buy once
                    </button>
                  </>
                ) : (
                  soon
                ),
              )}
          {p.feat.badge === "off"
            ? null
            : box(
                "Remove “Powered by KobaCart”",
                paid
                  ? "Included in your plan. Your store shows no KobaCart badge."
                  : p.extras.badgeUntil
                    ? `Removed until ${day(p.extras.badgeUntil)}. Renews once a year.`
                    : "Hide the KobaCart badge at the bottom of this store for a year. Included free on Growth and Pro.",
                paid ? (
                  own("Included")
                ) : p.extras.badgeUntil ? (
                  own("Active")
                ) : live("badge") ? (
                  <>
                    <b className="text-lg">
                      {naira(p.cat.badge)}
                      <small className="text-xs text-muted">/year</small>
                    </b>
                    <button
                      type="button"
                      className={cn(btn, "bg-emerald text-white")}
                      onClick={() =>
                        setCo({
                          title: "Remove the “Powered by” badge",
                          items: [{ kind: "BADGE" }],
                          note: "Lasts one year, for this store. Included free if you move to Growth or Pro.",
                          done: "Badge removed from your store",
                        })
                      }
                    >
                      Remove badge
                    </button>
                  </>
                ) : (
                  soon
                ),
              )}
          {p.feat.domain === "off" && p.feat.domainNew === "off"
            ? null
            : box(
                "Your own domain",
                !paid
                  ? "Use an address like yourbrand.com. Available on Growth and Pro."
                  : p.extras.domainSetup
                    ? "Set up. Manage it in Domains."
                    : "Connect a domain you already own, or let us buy a new one for you.",
                !paid ? (
                  <button
                    type="button"
                    className={cn(btn, "border border-line")}
                    onClick={() => upgrade("GROWTH")}
                  >
                    See Growth
                  </button>
                ) : (
                  <a className={cn(btn, "border border-line")} href="/dashboard/domains">
                    {p.extras.domainSetup ? "Manage" : "Set up"}
                  </a>
                ),
              )}
          {p.feat.tpl === "off"
            ? null
            : box(
                "Templates",
                `${p.owned.length ? `You own ${p.owned.join(", ")}. ` : ""}Premium templates can be bought one at a time. The price is on each template. Bought templates work on all your stores.`,
                p.plan === "PRO" ? (
                  own("All included")
                ) : (
                  <a className={cn(btn, "border border-line")} href="/dashboard/customise?market=1">
                    Browse templates
                  </a>
                ),
              )}
          {p.feat.wa === "off"
            ? null
            : box(
                "WhatsApp message credits",
                !paid
                  ? "Automatic WhatsApp order alerts are on Growth and Pro. Buyers can still message you with WhatsApp chat links on every plan."
                  : `Used for automatic order alerts${p.plan === "PRO" ? " after your 150 free messages each month" : ""}. Bought credits never expire. Failed messages don’t use credits.${p.usage.wa ? ` You have ${p.usage.wa}.` : ""}`,
                !paid ? (
                  <button
                    type="button"
                    className={cn(btn, "border border-line")}
                    onClick={() => upgrade("GROWTH")}
                  >
                    See Growth
                  </button>
                ) : live("wa") ? (
                  <span className="flex flex-wrap gap-2">
                    {p.cat.wa.map(([n, pr]) => (
                      <button
                        key={n}
                        type="button"
                        className="rounded-xl border border-line px-3.5 py-2 text-left"
                        onClick={() =>
                          setCo({
                            title: "WhatsApp message credits",
                            items: [{ kind: "WA_CREDITS", size: n }],
                            note: "Credits never expire. One credit is used per delivered message.",
                            done: `${n} messages added`,
                          })
                        }
                      >
                        <b className="block">{n}</b>
                        <small className="font-semibold text-muted">{naira(pr)}</small>
                      </button>
                    ))}
                  </span>
                ) : (
                  soon
                ),
                true,
              )}
        </div>
      </section>

      <section className="rounded-card border border-line bg-surface p-5">
        <h2 className="text-lg font-extrabold">Payment method</h2>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-b border-line py-3">
          <div>
            <b className="block text-[14.5px]">Card</b>
            <small className="text-sm text-muted">
              Stored by Paystack. KobaCart never sees your card number.
            </small>
          </div>
          {p.sub?.card ? (
            <span className="flex items-center gap-3">
              <span className="font-semibold">
                {p.sub.card.brand} •••• {p.sub.card.last4}{" "}
                <small className="text-muted">{p.sub.card.exp}</small>
              </span>
              <button
                type="button"
                className={cn(btn, "border border-line")}
                onClick={() => setConfirmRm(true)}
              >
                Remove
              </button>
            </span>
          ) : (
            <span className="max-w-xs text-sm text-muted">
              No saved card. Tick “Save this card” the next time you pay.
            </span>
          )}
        </div>
        {paid && !p.sub?.granted ? (
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div>
              <b className="block text-[14.5px]">Automatic renewal</b>
              <small className="text-sm text-muted">
                {p.sub?.card
                  ? `We charge your saved card on ${day(p.sub.renews)} and email a reminder 3 days before.`
                  : "Save a card to turn this on. Without it, we email you a payment link before your plan ends."}
              </small>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(p.sub?.autoRenew && p.sub.card)}
              aria-label="Automatic renewal"
              disabled={!p.sub?.card || pending}
              onClick={() =>
                start(async () => {
                  const r = await cardAction(p.sub?.autoRenew ? "auto-off" : "auto-on");
                  setToast(
                    r.ok
                      ? p.sub?.autoRenew
                        ? "Automatic renewal off. We’ll email you a payment link instead."
                        : "Automatic renewal on"
                      : (r.error ?? ""),
                  );
                  router.refresh();
                })
              }
              className={cn(
                "relative h-7 w-12 rounded-full transition-colors disabled:opacity-50",
                p.sub?.autoRenew && p.sub.card ? "bg-emerald" : "bg-slate-300",
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 size-6 rounded-full bg-white shadow transition-all",
                  p.sub?.autoRenew && p.sub.card ? "left-[22px]" : "left-0.5",
                )}
              />
            </button>
          </div>
        ) : null}
        <p className="mt-2 text-[13px] text-muted">
          If a renewal payment fails, we try again for 7 days and your plan keeps working. After that, paid
          features pause until you pay. Your products, orders and purchases are never deleted.
        </p>
      </section>

      <section className="rounded-card border border-line bg-surface p-5">
        <h2 className="mb-2 text-lg font-extrabold">Billing history</h2>
        {p.history.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[460px] text-sm">
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th className="py-2 font-semibold">Date</th>
                  <th className="font-semibold">What</th>
                  <th className="text-right font-semibold">Amount</th>
                  <th className="pl-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {p.history.map((h) => (
                  <tr key={h.date + h.what.join()} className="border-t border-line">
                    <td className="py-2.5 whitespace-nowrap">{day(h.date)}</td>
                    <td>{h.what.join(" + ")}</td>
                    <td className="text-right font-bold">{naira(h.amount)}</td>
                    <td className="pl-3">
                      <span className="rounded-md bg-emerald/15 px-2 py-0.5 text-xs font-bold text-emerald-deep">
                        {h.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted">No payments yet.</p>
        )}
      </section>

      {co ? (
        <Checkout
          title={co.title}
          items={co.items}
          note={co.note}
          opts={co.opts}
          recurring={co.recurring}
          after={(c) => (c.dom === "new" ? "/dashboard/domains?new=1" : null)}
          onClose={() => setCo(null)}
          onPaid={(c) => {
            setCo(null);
            setToast(co.done);
            if (c.dom === "new") router.push("/dashboard/domains?new=1");
            else router.refresh();
          }}
        />
      ) : null}

      {down ? (
        // biome-ignore lint/a11y/noStaticElementInteractions: backdrop closes the dialog; keyboard users have Escape and the close button
        <div
          role="presentation"
          className="fixed inset-0 z-[60] grid place-items-center bg-black/45 p-4"
          onClick={(e) => e.target === e.currentTarget && setDown(null)}
          onKeyDown={(e) => e.key === "Escape" && setDown(null)}
        >
          <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-card bg-surface p-5">
            <h2 className="text-xl font-extrabold">
              {down === "STARTER" ? "Cancel your plan" : `Move to ${PLANS[down].name}`}
            </h2>
            <p className="mt-2 text-sm text-muted">
              You keep {PLANS[p.plan].name} until <b className="text-ink">{day(p.sub?.renews ?? null)}</b>,
              then move to {PLANS[down].name}. No refund for the rest of this period.
            </p>
            {over(down).length ? (
              <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                <b>On {day(p.sub?.renews ?? null)}:</b>
                <ul className="mt-1 list-disc pl-5">
                  {over(down).map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <p className="mt-3 text-[13px] text-muted">
              Bought templates, product slots and WhatsApp credits stay yours.
            </p>
            <button
              type="button"
              disabled={pending}
              className="mt-4 h-11 w-full rounded-button bg-red-600 font-bold text-white"
              onClick={() =>
                start(async () => {
                  const r = await changePlanAction(down);
                  setDown(null);
                  setToast(
                    r.ok
                      ? `You’ll move to ${PLANS[down].name} on ${day(p.sub?.renews ?? null)}`
                      : (r.error ?? ""),
                  );
                  router.refresh();
                })
              }
            >
              {down === "STARTER" ? "Cancel plan" : `Move to ${PLANS[down].name}`}
            </button>
            <button
              type="button"
              className="mt-2 h-11 w-full rounded-button bg-sub font-bold"
              onClick={() => setDown(null)}
            >
              Keep {PLANS[p.plan].name}
            </button>
          </div>
        </div>
      ) : null}

      {confirmRm ? (
        // biome-ignore lint/a11y/noStaticElementInteractions: backdrop closes the dialog; keyboard users have Escape and the close button
        <div
          role="presentation"
          className="fixed inset-0 z-[60] grid place-items-center bg-black/45 p-4"
          onClick={(e) => e.target === e.currentTarget && setConfirmRm(false)}
          onKeyDown={(e) => e.key === "Escape" && setConfirmRm(false)}
        >
          <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-card bg-surface p-5">
            <h2 className="text-xl font-extrabold">Remove your saved card?</h2>
            <p className="mt-2 text-sm text-muted">
              Automatic renewal turns off. We’ll email you a payment link before your plan ends.
            </p>
            <button
              type="button"
              disabled={pending}
              className="mt-4 h-11 w-full rounded-button bg-red-600 font-bold text-white"
              onClick={() =>
                start(async () => {
                  await cardAction("remove");
                  setConfirmRm(false);
                  setToast("Card removed");
                  router.refresh();
                })
              }
            >
              Remove card
            </button>
            <button
              type="button"
              className="mt-2 h-11 w-full rounded-button bg-sub font-bold"
              onClick={() => setConfirmRm(false)}
            >
              Keep it
            </button>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-[70] -translate-x-1/2 rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white shadow-xl lg:bottom-6"
        >
          {toast}
        </div>
      ) : null}
    </main>
  );
}
