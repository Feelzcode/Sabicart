import type { Metadata } from "next";
import { LogoMark } from "@/components/logo";
import { requireAdmin } from "@/server/admin";
import { getDb } from "@/server/db";
import { AdminNav } from "./nav";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  const held = await getDb().store.count({ where: { payoutsHeld: true } });
  const initials = `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase() || "A";
  return (
    <div className="min-h-dvh bg-canvas lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col bg-navy p-4 text-slate-300 lg:flex">
        <a href="/admin" className="mb-5 flex items-center gap-2.5 px-2 text-white">
          <LogoMark />
          <span className="font-extrabold leading-tight">
            SabiCart
            <small className="block text-[11px] font-bold uppercase tracking-wider text-emerald">Admin</small>
          </span>
        </a>
        <AdminNav held={held} />
        <div className="mt-auto grid gap-3 border-t border-white/10 pt-4">
          <a href="/dashboard" className="px-2 text-sm font-semibold hover:text-white">
            My store ↗
          </a>
          <div className="flex items-center gap-2.5 px-2">
            <span className="grid size-8 place-items-center rounded-full bg-emerald text-xs font-bold text-white">
              {initials}
            </span>
            <span className="min-w-0 text-xs">
              <b className="block truncate text-sm text-white">{user.firstName || "Admin"}</b>
              <span className="block truncate">{user.email}</span>
            </span>
          </div>
        </div>
      </aside>
      <div className="min-w-0 px-4 pb-16 pt-5 sm:px-8">
        <div className="mb-3 flex items-center justify-between lg:hidden">
          <span className="flex items-center gap-2 font-extrabold">
            <LogoMark /> SabiCart{" "}
            <span className="rounded-full bg-navy px-2 py-0.5 text-[11px] font-bold text-white">Admin</span>
          </span>
          <a href="/dashboard" className="text-sm font-semibold text-muted">
            My store
          </a>
        </div>
        <AdminNav mobile held={held} />
        {children}
      </div>
    </div>
  );
}
