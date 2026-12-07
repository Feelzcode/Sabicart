import type { Metadata } from "next";
import { LogoMark } from "@/components/logo";
import { requireAdmin } from "@/server/admin";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="sticky top-0 z-10 bg-navy text-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3">
          <span className="flex items-center gap-2 font-extrabold">
            <LogoMark /> SabiCart{" "}
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs font-bold">Admin</span>
          </span>
          <nav className="flex gap-4 text-sm font-semibold text-slate-300">
            <a href="/admin" className="hover:text-white">
              Overview
            </a>
            <a href="/admin/settings" className="hover:text-white">
              Site settings
            </a>
            <a href="/dashboard" className="hover:text-white">
              My store
            </a>
            <a href="/" target="_blank" rel="noopener" className="hover:text-white">
              View homepage ↗
            </a>
          </nav>
          <span className="ml-auto truncate text-xs text-slate-400">{user.email}</span>
        </div>
      </header>
      <main className="mx-auto max-w-5xl p-5 sm:p-8">{children}</main>
    </div>
  );
}
