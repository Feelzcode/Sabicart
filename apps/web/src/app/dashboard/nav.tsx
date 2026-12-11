"use client";

import { cn } from "@sabicart/ui";
import { usePathname } from "next/navigation";

const ITEMS = [
  ["/dashboard", "Overview", "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1Z"],
  ["/dashboard/orders", "Orders", "M6 3h12v18l-3-2-3 2-3-2-3 2ZM9 8h6M9 12h6"],
  ["/dashboard/products", "Products", "M3 7.5 12 3l9 4.5v9L12 21l-9-4.5ZM3 7.5l9 4.5 9-4.5M12 12v9"],
  ["/dashboard/customise", "Customise store", "m14.5 4.5 5 5L9 20H4v-5L14.5 4.5ZM12 7l5 5"],
  [
    "/dashboard/delivery",
    "Delivery",
    "M2 6h11v10H2zM13 10h4l3 3v3h-7M6 18a1.8 1.8 0 1 0 0 .1M17 18a1.8 1.8 0 1 0 0 .1",
    "desk",
  ],
  [
    "/dashboard/problems",
    "Problems",
    "M12 9v4M12 17h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z",
    "desk",
  ],
  [
    "/dashboard/reviews",
    "Reviews & trust",
    "m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z",
    "desk",
  ],
  ["/dashboard/billing", "Plan & billing", "M3 8l4 4 5-7 5 7 4-4-2 11H5ZM5 19h14", "desk"],
  [
    "/dashboard/domains",
    "Domains",
    "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18",
    "desk",
  ],
  [
    "/dashboard/settings",
    "Settings",
    "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 13a7.5 7.5 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-1.7-1L15 3h-4l-.3 2.6a7.6 7.6 0 0 0-1.7 1l-2.4-1-2 3.4 2 1.6a7.5 7.5 0 0 0 0 2l-2 1.6 2 3.4 2.4-1c.5.4 1.1.7 1.7 1L11 21h4l.3-2.6c.6-.3 1.2-.6 1.7-1l2.4 1 2-3.4Z",
  ],
] as const;

export function DashNav({ mobile = false }: { mobile?: boolean }) {
  const path = usePathname();
  const active = (href: string) => (href === "/dashboard" ? path === href : path.startsWith(href));
  if (mobile)
    return (
      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {ITEMS.filter((i) => i[3] !== "desk").map(([href, label, d]) => (
          <a
            key={href}
            href={href}
            className={cn(
              "flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold",
              active(href) ? "text-emerald-deep" : "text-muted",
            )}
          >
            <Icon d={d} />
            {label.replace(" store", "")}
          </a>
        ))}
      </nav>
    );
  return (
    <nav className="grid gap-1">
      {ITEMS.map(([href, label, d]) => (
        <a
          key={href}
          href={href}
          className={cn(
            "flex items-center gap-3 rounded-button px-3 py-2.5 text-[15px] font-semibold transition",
            active(href) ? "bg-navy-select text-ink" : "text-muted hover:bg-sub hover:text-ink",
          )}
        >
          <Icon d={d} />
          {label}
        </a>
      ))}
    </nav>
  );
}

const Icon = ({ d }: { d: string }) => (
  <svg
    viewBox="0 0 24 24"
    className="size-5"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);
