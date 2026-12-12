"use client";

import { cn } from "@sabicart/ui";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { LogoMark, Wordmark } from "@/components/logo";
import { ThemeMenu } from "@/components/theme-menu";

/** Dashboard frame, matching the approved preview: sidebar, store switcher, page header, phone bar. */

type Store = { id: string; name: string; logo: string | null };
type Ctx = { store: Store; stores: Store[]; url: string; host: string; admin: boolean };
const DashCtx = createContext<Ctx | null>(null);
const useDash = () => useContext(DashCtx) as Ctx;

/** Icons from the preview (24px, stroke 1.8). */
const I: Record<string, React.ReactNode> = {
  home: <path d="M3 11 12 4l9 7v9h-6v-6H9v6H3z" />,
  orders: (
    <>
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
      <path d="M9 8h6M9 12h6" />
    </>
  ),
  box: (
    <>
      <path d="M3 7l9-4 9 4v10l-9 4-9-4z" />
      <path d="M3 7l9 4 9-4M12 11v10" />
    </>
  ),
  link: (
    <>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </>
  ),
  brush: (
    <>
      <path d="M14.5 4.5l5 5L10 19H5v-5z" />
      <path d="M12.5 6.5l5 5" />
    </>
  ),
  truck: (
    <>
      <path d="M2 6h11v10H2zM13 10h4l3 3v3h-7" />
      <circle cx="6" cy="18" r="1.8" />
      <circle cx="17" cy="18" r="1.8" />
    </>
  ),
  card: (
    <>
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M2 10h20" />
    </>
  ),
  star: <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />,
  shield: (
    <>
      <path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z" />
      <path d="m8.5 12 2.5 2.5 4.5-5" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </>
  ),
  crown: (
    <>
      <path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z" />
      <path d="M5 19h14" />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </>
  ),
  spark: <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />,
  bolt: <path d="M13 2 4 14h7l-1 8 9-12h-7z" />,
  pos: (
    <>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M8 7h8M8 11h8M8 15h3" />
    </>
  ),
  swap: <path d="m7 15 5 5 5-5M7 9l5-5 5 5" />,
  ext: <path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6" />,
  more: (
    <>
      <circle cx="5" cy="12" r="1.5" />
      <circle cx="12" cy="12" r="1.5" />
      <circle cx="19" cy="12" r="1.5" />
    </>
  ),
  admin: <path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6zM12 8v5M12 16h.01" />,
};
export const Ic = ({ k, className }: { k: string; className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className ?? "size-[19px]"}
  >
    {I[k]}
  </svg>
);

/** The preview's menu, in its order. `also` marks other pages that light up the same item. */
const NAV: { href: string; label: string; icon: string; soon?: boolean; also?: string[] }[] = [
  { href: "/dashboard", label: "Overview", icon: "home" },
  { href: "/dashboard/orders", label: "Orders", icon: "orders", also: ["/dashboard/problems"] },
  { href: "/dashboard/products", label: "Products", icon: "box" },
  { href: "/dashboard/links", label: "Link in bio", icon: "link" },
  { href: "/dashboard/customise", label: "Customise store", icon: "brush" },
  { href: "/dashboard/delivery", label: "Delivery", icon: "truck" },
  { href: "/dashboard/payments", label: "Payments", icon: "card", also: ["/dashboard/settings/payments"] },
  { href: "/dashboard/reviews", label: "Reviews", icon: "star" },
  { href: "/dashboard/trust", label: "Trust & badges", icon: "shield" },
  { href: "/dashboard/domains", label: "Domains", icon: "globe" },
  { href: "/dashboard/billing", label: "Plan & billing", icon: "crown" },
  { href: "/dashboard/settings", label: "Settings", icon: "gear" },
  { href: "/dashboard/studio", label: "AI Studio", icon: "spark", soon: true },
  { href: "/dashboard/automations", label: "Automations", icon: "bolt", soon: true },
  { href: "/dashboard/pos", label: "POS mode", icon: "pos", soon: true },
];

function useActive() {
  const path = usePathname();
  return (n: (typeof NAV)[number]) => {
    const hit = (h: string) => (h === "/dashboard" ? path === h : path === h || path.startsWith(`${h}/`));
    if (n.href === "/dashboard/settings" && path.startsWith("/dashboard/settings/payments")) return false;
    return hit(n.href) || (n.also ?? []).some(hit);
  };
}

const Soon = () => (
  <span className="ml-auto rounded-lg bg-emerald/12 px-2 py-[3px] text-[11px] font-extrabold tracking-[.02em] text-emerald-deep">
    Soon
  </span>
);

/** Store photo, or the first letter on navy. */
export function StoreAvatar({ store, className }: { store: Store; className?: string }) {
  return store.logo ? (
    // biome-ignore lint/performance/noImgElement: small store photo
    <img
      src={store.logo.replace("/image/upload/", "/image/upload/c_fill,w_80,h_80/")}
      alt=""
      className={cn("flex-none object-cover", className)}
    />
  ) : (
    <span
      className={cn(
        "grid flex-none place-items-center bg-[#0A1628] text-[13px] font-extrabold text-white",
        className,
      )}
    >
      {store.name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function SwitchMenu({ onClose, anchor }: { onClose: () => void; anchor: DOMRect | null }) {
  const { store, stores } = useDash();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => !box.current?.contains(e.target as Node) && onClose();
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    setTimeout(() => addEventListener("click", h), 0);
    addEventListener("keydown", k);
    return () => {
      removeEventListener("click", h);
      removeEventListener("keydown", k);
    };
  }, [onClose]);
  const top = anchor ? anchor.bottom + 6 : 70;
  const left = anchor ? Math.min(anchor.left, (typeof window === "undefined" ? 400 : innerWidth) - 332) : 12;
  return (
    <div
      ref={box}
      role="menu"
      style={{ top, left: Math.max(12, left) }}
      className="fixed z-[75] w-[320px] max-w-[calc(100vw-24px)] rounded-2xl border border-line bg-surface p-2 shadow-[0_24px_60px_rgba(15,23,42,.18)]"
    >
      <div className="flex items-center justify-between px-2 pt-1.5 pb-2 text-xs font-bold tracking-[.04em] text-muted">
        YOUR STORES <small className="font-semibold tracking-normal">{stores.length}</small>
      </div>
      {stores.map((s) => (
        <a
          key={s.id}
          href={`/dashboard/switch?store=${s.id}`}
          role="menuitemradio"
          aria-checked={s.id === store.id}
          aria-current={s.id === store.id}
          className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-ink hover:bg-sub aria-[current=true]:bg-navy-select"
        >
          <StoreAvatar store={s} className="size-8 rounded-[9px]" />
          <b className="min-w-0 flex-1 truncate text-sm">{s.name}</b>
          {s.id === store.id ? <span className="font-extrabold text-emerald">✓</span> : null}
        </a>
      ))}
    </div>
  );
}

function Switcher({ compact = false }: { compact?: boolean }) {
  const { store, stores } = useDash();
  const [open, setOpen] = useState<DOMRect | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const toggle = () => setOpen((o) => (o ? null : (btn.current?.getBoundingClientRect() ?? null)));
  return (
    <>
      {compact ? (
        <button
          ref={btn}
          type="button"
          onClick={toggle}
          aria-haspopup="menu"
          aria-expanded={!!open}
          className="mb-3 inline-flex max-w-full items-center gap-2 rounded-[22px] border border-line bg-surface py-1 pr-3 pl-1 text-ink"
        >
          <StoreAvatar store={store} className="size-7 rounded-full" />
          <b className="truncate text-sm">{store.name}</b>
          <Ic k="swap" className="size-[15px] flex-none text-muted" />
        </button>
      ) : (
        <button
          ref={btn}
          type="button"
          onClick={toggle}
          aria-haspopup="menu"
          aria-expanded={!!open}
          className="-mt-2 mb-4 flex w-full items-center gap-2.5 rounded-xl border border-line bg-canvas px-2.5 py-2 text-left text-ink transition hover:bg-navy-select"
        >
          <StoreAvatar store={store} className="size-8 rounded-[9px]" />
          <span className="min-w-0 flex-1">
            <b className="block truncate text-sm">{store.name}</b>
            <small className="text-[11.5px] text-muted">
              {stores.length} {stores.length === 1 ? "store" : "stores"} · switch
            </small>
          </span>
          <Ic k="swap" className="size-4 flex-none text-muted" />
        </button>
      )}
      {open ? <SwitchMenu anchor={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

function SideNav() {
  const active = useActive();
  const { store, admin } = useDash();
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col overflow-y-auto border-r border-line bg-surface px-3 py-[18px] md:flex md:items-center lg:items-stretch">
      <a
        href="/dashboard"
        className="mx-2 mb-[22px] flex items-center gap-2 text-[15px] font-extrabold text-ink md:mx-0 lg:mx-2"
      >
        <LogoMark className="size-[22px]" />
        <span className="md:hidden lg:inline">
          <Wordmark />
        </span>
      </a>
      <div className="hidden w-full lg:block">
        <Switcher />
      </div>
      {NAV.map((n) => {
        const on = active(n);
        return (
          <a
            key={n.href}
            href={n.href}
            title={n.label}
            aria-current={on ? "page" : undefined}
            className={cn(
              "group relative mb-0.5 flex items-center gap-[11px] rounded-[10px] px-3 py-2.5 text-[14.5px] font-semibold no-underline transition-colors",
              "md:h-[46px] md:w-[52px] md:flex-none md:justify-center md:p-0 md:text-[0px] lg:h-auto lg:w-auto lg:justify-start lg:px-3 lg:py-2.5 lg:text-[14.5px]",
              on ? "bg-navy-select text-ink" : "text-muted hover:bg-sub hover:text-ink",
            )}
          >
            {on ? (
              <span className="absolute top-2 bottom-2 -left-3 w-[3px] rounded-sm bg-emerald md:-left-2.5 lg:-left-3" />
            ) : null}
            <Ic
              k={n.icon}
              className="size-[19px] transition-transform group-hover:scale-110 md:size-[21px] lg:size-[19px]"
            />
            <span className="md:hidden lg:inline">{n.label}</span>
            {n.soon ? (
              <span className="md:hidden lg:ml-auto lg:inline">
                <Soon />
              </span>
            ) : null}
          </a>
        );
      })}
      {admin ? (
        <a
          href="/admin"
          title="Admin"
          className="group relative mb-0.5 flex items-center gap-[11px] rounded-[10px] px-3 py-2.5 text-[14.5px] font-semibold text-muted no-underline transition-colors hover:bg-sub hover:text-ink md:h-[46px] md:w-[52px] md:flex-none md:justify-center md:p-0 md:text-[0px] lg:h-auto lg:w-auto lg:justify-start lg:px-3 lg:py-2.5 lg:text-[14.5px]"
        >
          <Ic
            k="admin"
            className="size-[19px] transition-transform group-hover:scale-110 md:size-[21px] lg:size-[19px]"
          />
          <span className="md:hidden lg:inline">Admin ↗</span>
        </a>
      ) : null}
      <a
        href="/dashboard/settings"
        aria-label="Settings"
        className="mt-auto flex items-center gap-2.5 rounded-xl border-t border-line p-2.5 text-inherit no-underline hover:bg-sub md:w-[52px] md:justify-center md:px-0 lg:w-auto lg:justify-start lg:px-2.5"
      >
        <StoreAvatar store={store} className="size-9 rounded-full" />
        <span className="min-w-0 md:hidden lg:block">
          <b className="block truncate text-sm">{store.name}</b>
          <small className="text-muted">Settings</small>
        </span>
      </a>
    </aside>
  );
}

function PhoneBar() {
  const active = useActive();
  const { admin } = useDash();
  const [more, setMore] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const path = usePathname();
  // biome-ignore lint/correctness/useExhaustiveDependencies: close the sheet on navigation
  useEffect(() => setMore(false), [path]);
  useEffect(() => {
    if (!more) return;
    const h = (e: MouseEvent) => !sheet.current?.contains(e.target as Node) && setMore(false);
    setTimeout(() => addEventListener("click", h), 0);
    return () => removeEventListener("click", h);
  }, [more]);
  const tab = (n: (typeof NAV)[number]) => (
    <a
      href={n.href}
      className={cn(
        "flex flex-col items-center justify-center gap-[3px] text-[11px] font-bold no-underline",
        active(n) ? "text-emerald" : "text-muted",
      )}
    >
      <Ic k={n.icon} className="size-[22px]" />
      {n.label}
    </a>
  );
  const [overview, orders, products, ...rest] = NAV as [
    (typeof NAV)[number],
    (typeof NAV)[number],
    (typeof NAV)[number],
    ...typeof NAV,
  ];
  const moreOn = rest.some((n) => active(n));
  return (
    <>
      <nav
        aria-label="Dashboard"
        className="fixed inset-x-0 bottom-0 z-50 grid h-[calc(64px+env(safe-area-inset-bottom))] grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {tab(overview)}
        {tab(orders)}
        <a
          href="/dashboard/products/new"
          aria-label="Add product"
          className="relative -top-[18px] grid place-items-center"
        >
          <span className="grid size-14 place-items-center rounded-[18px] bg-emerald text-[28px] text-white shadow-[0_12px_26px_rgba(16,185,129,.4)]">
            +
          </span>
        </a>
        {tab(products)}
        <button
          type="button"
          onClick={() => setMore(true)}
          className={cn(
            "flex flex-col items-center justify-center gap-[3px] border-0 bg-transparent text-[11px] font-bold",
            moreOn ? "text-emerald" : "text-muted",
          )}
        >
          <Ic k="more" className="size-[22px]" />
          More
        </button>
      </nav>
      <div
        ref={sheet}
        aria-hidden={!more}
        className={cn(
          "fixed inset-x-0 bottom-0 z-[60] grid rounded-t-[22px] bg-surface px-4 pt-3.5 pb-[calc(24px+env(safe-area-inset-bottom))] shadow-[0_-20px_40px_rgba(0,0,0,.15)] transition-transform duration-300 md:hidden",
          more ? "translate-y-0" : "pointer-events-none translate-y-[105%]",
        )}
      >
        <i className="mx-auto mb-2 block h-1 w-10 rounded bg-line" />
        {[...rest, ...(admin ? [{ href: "/admin", label: "Admin ↗", icon: "admin" }] : [])].map((n) => (
          <a
            key={n.href}
            href={n.href}
            tabIndex={more ? 0 : -1}
            className={cn(
              "flex items-center gap-3 border-b border-line px-1 py-3.5 text-[15px] font-semibold no-underline",
              "soon" in n && n.soon ? "text-muted" : "text-ink",
            )}
          >
            <Ic k={n.icon} className="size-5 text-muted" />
            <span className="flex-1">{n.label}</span>
            {"soon" in n && n.soon ? <Soon /> : null}
          </a>
        ))}
      </div>
    </>
  );
}

export function DashShell({ children, ...ctx }: Ctx & { children: React.ReactNode }) {
  return (
    <DashCtx.Provider value={ctx}>
      <div className="min-h-dvh bg-canvas md:grid md:grid-cols-[84px_minmax(0,1fr)] lg:grid-cols-[240px_minmax(0,1fr)]">
        <SideNav />
        <div className="min-w-0 px-[clamp(16px,3vw,32px)] pt-[22px] pb-[100px]">
          <div className="lg:hidden">
            <Switcher compact />
          </div>
          {children}
        </div>
      </div>
      <PhoneBar />
    </DashCtx.Provider>
  );
}

/**
 * The preview's page header: title, "Store live" pill, and light/dark and open-store buttons.
 * `back` adds a link above the content (e.g. "← Products"), as the preview does.
 */
export function DashTop({ title, children }: { title: React.ReactNode; children?: React.ReactNode }) {
  const { url, host } = useDash();
  return (
    <>
      <div className="mb-[22px] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[clamp(22px,2.6vw,30px)] font-extrabold leading-tight tracking-tight [&_em]:text-emerald [&_em]:not-italic">
            {title}
          </h1>
          <a
            href={url}
            target="_blank"
            rel="noopener"
            className="mt-1.5 inline-flex max-w-full items-center gap-1.5 rounded-[14px] bg-emerald/12 px-2.5 py-[5px] text-[12.5px] font-bold text-emerald-deep no-underline"
          >
            <i className="size-[7px] flex-none rounded-full bg-emerald" />
            <span className="truncate">Store live · {host}</span>
          </a>
        </div>
        <div className="flex gap-2">
          <ThemeMenu big />
          <a
            href={url}
            target="_blank"
            rel="noopener"
            aria-label="View my store"
            className="grid size-11 place-items-center rounded-xl border border-line bg-surface text-[#1769E8]"
          >
            <Ic k="ext" className="size-5" />
          </a>
        </div>
      </div>
      {children}
    </>
  );
}
