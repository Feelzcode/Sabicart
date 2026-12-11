import type { Metadata } from "next";
import { LogoMark, Wordmark } from "@/components/logo";
import { requireAdmin } from "@/server/admin";
import { getDb } from "@/server/db";
import { AdminNav } from "./nav";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  const [held, cases] = await Promise.all([
    getDb().store.count({ where: { payoutsHeld: true } }),
    getDb().case.count({ where: { stage: "ESCALATED" } }),
  ]);
  const initials = `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase() || "A";
  return (
    <div className="min-h-dvh bg-canvas lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col bg-navy p-4 text-slate-300 lg:flex">
        <a href="/admin" className="mb-5 flex items-center gap-2.5 px-2 text-white">
          <LogoMark />
          <span className="font-extrabold leading-tight">
            <Wordmark />
            <small className="block text-[11px] font-bold uppercase tracking-wider text-emerald">Admin</small>
          </span>
        </a>
        <AdminNav held={held} cases={cases} />
        <div className="mt-auto grid gap-3 border-t border-white/10 pt-4">
          <a href="/dashboard" className="px-2 text-sm font-semibold hover:text-white">
            My store ↗
          </a>
          <a
            href="/account"
            className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-white/5"
            title="Your profile"
          >
            {user.avatarUrl ? (
              // biome-ignore lint/performance/noImgElement: small avatar
              <img
                src={user.avatarUrl.replace("/image/upload/", "/image/upload/c_fill,g_face,w_64,h_64/")}
                alt=""
                className="size-8 rounded-full object-cover"
              />
            ) : (
              <span className="grid size-8 place-items-center rounded-full bg-emerald text-xs font-bold text-white">
                {initials}
              </span>
            )}
            <span className="min-w-0 flex-1 text-xs">
              <b className="block truncate text-sm text-white">
                {[user.firstName, user.lastName].filter(Boolean).join(" ") || "Add your name"}
              </b>
              <span className="block truncate">Your profile · {user.email}</span>
            </span>
          </a>
        </div>
      </aside>
      <div className="min-w-0 px-4 pb-16 pt-5 sm:px-8">
        <div className="mb-3 flex items-center justify-between lg:hidden">
          <span className="flex items-center gap-2 font-extrabold">
            <LogoMark /> <Wordmark />{" "}
            <span className="rounded-full bg-navy px-2 py-0.5 text-[11px] font-bold text-white">Admin</span>
          </span>
          <span className="flex gap-3 text-sm font-semibold text-muted">
            <a href="/account">Profile</a>
            <a href="/dashboard">My store</a>
          </span>
        </div>
        <AdminNav mobile held={held} cases={cases} />
        {children}
      </div>
    </div>
  );
}
