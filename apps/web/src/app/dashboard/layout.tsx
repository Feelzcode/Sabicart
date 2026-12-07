import { redirect } from "next/navigation";
import { LogoMark } from "@/components/logo";
import { storeUrl } from "@/lib/store-url";
import { isAdminEmail } from "@/server/admin";
import { getPrimaryStore, requireUser } from "@/server/session";
import { signOut } from "../login/actions";
import { DashNav } from "./nav";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/dashboard");
  const store = await getPrimaryStore(user.id);
  if (!store) redirect("/onboarding");
  const initials = `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase() || "S";
  return (
    <div className="min-h-dvh bg-canvas lg:grid lg:grid-cols-[256px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface p-4 lg:flex">
        <span className="mb-5 flex items-center gap-2 px-2 font-extrabold">
          <LogoMark /> SabiCart
        </span>
        <div className="mb-4 flex items-center gap-3 rounded-button border border-line px-3 py-2.5">
          <span className="grid size-9 place-items-center rounded-lg bg-navy text-sm font-bold text-white">
            {store.name.slice(0, 1).toUpperCase()}
          </span>
          <span className="min-w-0">
            <b className="block truncate text-sm">{store.name}</b>
            <a
              href={storeUrl(store.slug)}
              target="_blank"
              rel="noopener"
              className="block truncate text-xs text-muted hover:text-ink"
            >
              View store ↗
            </a>
          </span>
        </div>
        <DashNav />
        {isAdminEmail(user.email) ? (
          <a
            href="/admin"
            className="mt-2 rounded-button px-3 py-2 text-sm font-semibold text-muted hover:bg-sub hover:text-ink"
          >
            Admin ↗
          </a>
        ) : null}
        <div className="mt-auto flex items-center gap-3 border-t border-line px-2 pt-4">
          <span className="grid size-9 flex-none place-items-center rounded-full bg-navy text-xs font-bold text-white">
            {initials}
          </span>
          <span className="min-w-0 flex-1">
            <b className="block truncate text-sm">{user.firstName || user.email}</b>
            <small className="block truncate text-xs text-muted">{user.email}</small>
          </span>
          <form action={signOut}>
            <button type="submit" className="text-xs font-semibold text-muted hover:text-ink">
              Log out
            </button>
          </form>
        </div>
      </aside>
      <div className="min-w-0 pb-24 lg:pb-0">{children}</div>
      <DashNav mobile />
    </div>
  );
}
