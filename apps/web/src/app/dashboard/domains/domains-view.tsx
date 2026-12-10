"use client";

import type { Catalog, FeatureState, PaidFeature, PlanId } from "@sabicart/core";
import { cn } from "@sabicart/ui";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Checkout } from "@/components/checkout";
import type { Item } from "@/server/billing";
import { addDomainAction } from "./actions";

const naira = (k: number) => `₦${Math.round(k / 100).toLocaleString("en-NG")}`;
const btn = "inline-flex h-10 items-center justify-center rounded-button px-4 text-sm font-bold";

export function DomainsView(p: {
  owner: boolean;
  plan: PlanId;
  storeName: string;
  slug: string;
  link: string;
  short: string | null;
  cat: Catalog;
  feat: Record<PaidFeature, FeatureState>;
  setupPaid: boolean;
  domains: { host: string; status: string }[];
  registering: string[];
  openNew: boolean;
}) {
  const router = useRouter();
  const [co, setCo] = useState<null | { title: string; items: Item[]; note: string }>(null);
  const [search, setSearch] = useState(p.openNew && p.plan !== "STARTER");
  const [q, setQ] = useState(p.slug.replace(/[^a-z0-9-]/g, ""));
  const [shown, setShown] = useState(q);
  const [add, setAdd] = useState(false);
  const [host, setHost] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const starter = p.plan === "STARTER";
  const connectLive = p.feat.domain === "live";
  const newLive = p.feat.domainNew === "live";
  const awaiting = p.setupPaid && !p.domains.length && !p.registering.length;

  return (
    <main className="mx-auto grid w-full max-w-4xl grid-cols-[minmax(0,1fr)] gap-4 p-4 pb-28 sm:p-6">
      <div>
        <h1 className="text-[28px] font-extrabold tracking-tight sm:text-3xl">Domains</h1>
        <p className="text-sm text-muted">The address buyers type to reach {p.storeName}.</p>
      </div>
      {starter ? (
        <div className="grid gap-1.5 rounded-card border border-emerald/35 bg-emerald/10 p-4">
          <b>Your own domain is on Growth and Pro</b>
          <span className="text-sm text-muted">
            Use an address like yourbrand.com. Your KobaCart link keeps working too.
          </span>
          <a href="/dashboard/billing" className={cn(btn, "mt-1 justify-self-start bg-emerald text-white")}>
            See plans
          </a>
        </div>
      ) : null}

      <section className="rounded-card border border-line bg-surface p-5">
        <h2 className="text-lg font-extrabold">Your store addresses</h2>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3">
          <span className="min-w-0">
            <small className="block text-xs text-muted">Free KobaCart link</small>
            <b className="break-all">{p.link.replace(/^https?:\/\//, "")}</b>
          </span>
          <span className="text-sm font-bold text-emerald-deep">● Live</span>
        </div>
        {p.short ? (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3">
            <span className="min-w-0">
              <small className="block text-xs text-muted">Short KobaCart link</small>
              <b className="break-all">{p.short.replace(/^https?:\/\//, "")}</b>
            </span>
            <span className="text-sm font-bold text-emerald-deep">● Live</span>
          </div>
        ) : null}
        {p.domains.map((d) => (
          <div key={d.host} className="mt-2 grid gap-2 rounded-xl border border-line p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                <small className="block text-xs text-muted">Your domain</small>
                <b className="break-all">{d.host}</b>
              </span>
              <span
                className={cn(
                  "text-sm font-bold",
                  d.status === "VERIFIED" ? "text-emerald-deep" : "text-amber-700",
                )}
              >
                {d.status === "VERIFIED"
                  ? "✓ Connected · SSL on"
                  : d.status === "FAILED"
                    ? "Couldn’t connect"
                    : "Setting up"}
              </span>
            </div>
            {d.status !== "VERIFIED" && !p.registering.includes(d.host) ? (
              <div className="rounded-lg bg-sub p-3 text-[13px]">
                <b className="block">Add these at your registrar (Namecheap, Whogohost…)</b>
                <div className="mt-2 grid grid-cols-[auto_auto_minmax(0,1fr)] gap-x-4 gap-y-1 font-mono text-[12.5px]">
                  <span className="font-sans font-bold text-muted">Type</span>
                  <span className="font-sans font-bold text-muted">Name</span>
                  <span className="font-sans font-bold text-muted">Value</span>
                  {d.host.split(".").length <= 2 || /\.(com|org|net)\.ng$/.test(d.host) ? (
                    <>
                      <span>A</span>
                      <span>@</span>
                      <span className="break-all">76.76.21.21</span>
                      <span>CNAME</span>
                      <span>www</span>
                      <span className="break-all">cname.vercel-dns.com</span>
                    </>
                  ) : (
                    <>
                      <span>CNAME</span>
                      <span>{d.host.split(".")[0]}</span>
                      <span className="break-all">cname.vercel-dns.com</span>
                    </>
                  )}
                </div>
                <p className="mt-2 text-muted">
                  We connect it on our side and turn on SSL, usually within 24 hours. We’ll email you when
                  it’s live.
                </p>
              </div>
            ) : null}
            {p.registering.includes(d.host) && d.status !== "VERIFIED" ? (
              <p className="rounded-lg bg-sub p-3 text-[13px] text-muted">
                We’re registering this domain in your name and connecting it. Usually within 24 hours. We’ll
                email you when it’s live.
              </p>
            ) : null}
          </div>
        ))}
      </section>

      {!starter && p.owner ? (
        <section className="rounded-card border border-line bg-surface p-5">
          <h2 className="text-lg font-extrabold">Add a domain</h2>
          <p className="mb-3 text-sm text-muted">Which one fits you?</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {p.feat.domain === "off" ? null : (
              <div className="grid gap-1.5 rounded-xl border border-line p-4">
                <b>I already own a domain</b>
                <p className="text-[13.5px] text-muted">
                  Bought it on Namecheap, Whogohost or elsewhere? Connect it to your store.
                </p>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[13.5px] text-muted">
                  {p.setupPaid ? (
                    <span className="font-bold text-emerald-deep">✓ Setup paid</span>
                  ) : (
                    <span>
                      <b className="text-ink">{naira(p.cat.domainConnect)}</b> setup, once
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={!connectLive && !p.setupPaid}
                    className={cn(btn, "border border-line disabled:opacity-60")}
                    onClick={() => {
                      setErr(null);
                      setAdd(true);
                    }}
                  >
                    {connectLive || p.setupPaid ? "Connect my domain" : "Coming soon"}
                  </button>
                </div>
              </div>
            )}
            {p.feat.domainNew === "off" ? null : (
              <div className="grid gap-1.5 rounded-xl border border-line p-4">
                <b>Get me a new domain</b>
                <p className="text-[13.5px] text-muted">
                  We buy it in your name and connect it for you, usually within 24 hours.
                </p>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[13.5px] text-muted">
                  <span>
                    Domain price + <b className="text-ink">{naira(p.cat.domainNew)}</b> setup
                  </span>
                  <button
                    type="button"
                    disabled={!newLive}
                    className={cn(btn, newLive ? "bg-emerald text-white" : "border border-line opacity-60")}
                    onClick={() => setSearch(true)}
                  >
                    {newLive ? "Find a domain" : "Coming soon"}
                  </button>
                </div>
              </div>
            )}
          </div>
          {awaiting ? (
            <p className="mt-3 text-sm font-semibold text-amber-800">
              Your setup is paid. Add the domain you own to finish.
            </p>
          ) : null}
        </section>
      ) : null}

      {add ? (
        <Modal onClose={() => setAdd(false)} title="Connect your domain">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setErr(null);
              if (!p.setupPaid) {
                setAdd(false);
                setCo({
                  title: "Connect your own domain",
                  items: [{ kind: "DOMAIN_CONNECT", host }],
                  note: `Pay once to connect ${host || "your domain"}. You keep paying your registrar for the domain itself.`,
                });
                return;
              }
              start(async () => {
                const r = await addDomainAction(host);
                if (r.ok) {
                  setAdd(false);
                  setToast("Domain added. Now add the DNS records.");
                  router.refresh();
                } else setErr(r.error ?? "");
              });
            }}
          >
            <label className="grid gap-1.5 text-sm font-bold">
              Domain you already own
              <input
                value={host}
                onChange={(e) => setHost(e.target.value)}
                required
                placeholder="yourbrand.com"
                autoComplete="off"
                className="h-12 rounded-xl border border-line bg-surface px-3 font-normal"
              />
            </label>
            <small className="mt-1 block text-xs text-muted">Don’t include https:// or www.</small>
            {err ? <p className="mt-2 text-sm font-semibold text-red-700">{err}</p> : null}
            <button
              type="submit"
              disabled={pending}
              className="mt-4 h-12 w-full rounded-button bg-emerald font-bold text-white"
            >
              {p.setupPaid ? "Add domain" : `Continue · ${naira(p.cat.domainConnect)} setup`}
            </button>
          </form>
        </Modal>
      ) : null}

      {search ? (
        <Modal onClose={() => setSearch(false)} title="Get a new domain">
          <p className="-mt-1 mb-3 text-sm text-muted">
            Type a name, pick an ending, and see the full price before you pay.
          </p>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const n = q
                .trim()
                .toLowerCase()
                .replace(/^https?:\/\//, "")
                .replace(/^www\./, "")
                .replace(/\..*$/, "")
                .replace(/[^a-z0-9-]/g, "");
              setQ(n);
              setShown(n);
            }}
          >
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Domain name"
              placeholder="yourbrand"
              className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3"
            />
            <button type="submit" className={cn(btn, "h-12 bg-emerald text-white")}>
              Show prices
            </button>
          </form>
          {shown ? (
            <div className="mt-3 divide-y divide-line rounded-xl border border-line px-3">
              {p.cat.tlds.map(([t, price]) => (
                <div key={t} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0">
                    <b className="block break-all">
                      {shown}
                      {t}
                    </b>
                    <small className="text-[13px] text-muted">{naira(price)} for the first year</small>
                  </span>
                  <button
                    type="button"
                    className={cn(btn, "border border-line")}
                    onClick={() => {
                      setSearch(false);
                      setCo({
                        title: "Get your new domain",
                        items: [{ kind: "DOMAIN_NEW", name: shown, tld: t }],
                        note: `We check ${shown}${t} is free, register it in your name and connect it to ${p.storeName}, usually within 24 hours. If it’s taken, we’ll contact you to pick another or refund you in full. It renews every year at the registrar’s price.`,
                      });
                    }}
                  >
                    Choose
                  </button>
                </div>
              ))}
            </div>
          ) : null}
          <p className="mt-3 text-[13px] text-muted">
            Plus a one-time <b className="text-ink">{naira(p.cat.domainNew)}</b> setup.
          </p>
        </Modal>
      ) : null}

      {co ? (
        <Checkout
          title={co.title}
          items={co.items}
          note={co.note}
          onClose={() => setCo(null)}
          onPaid={() => {
            setCo(null);
            setToast("Paid. We’ll email you when your domain is live.");
            router.refresh();
          }}
        />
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

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: backdrop closes the dialog; keyboard users have Escape and the close button
    <div
      role="presentation"
      className="fixed inset-0 z-[60] grid place-items-center bg-black/45 p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[92vh] w-full max-w-md overflow-auto rounded-card bg-surface p-5"
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-extrabold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="text-xl text-muted">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
