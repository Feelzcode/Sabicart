import { redirect } from "next/navigation";
import { LogoMark, Wordmark } from "@/components/logo";
import { ThemeMenu } from "@/components/theme-menu";
import { storeUrl } from "@/lib/store-url";
import { isAdminEmail } from "@/server/admin";
import { getMyStores, getPrimaryStore, requireUser } from "@/server/session";
import { signOut } from "../login/actions";
import { DashNav } from "./nav";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/dashboard");
  const store = await getPrimaryStore(user.id);
  if (!store) redirect("/onboarding");
  const stores = await getMyStores(user.id);
  const initials = `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase() || "S";
  return (
    <div className="min-h-dvh bg-canvas lg:grid lg:grid-cols-[256px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface p-4 lg:flex">
        <span className="mb-5 flex items-center gap-2 px-2 font-extrabold">
          <LogoMark /> <Wordmark />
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
        {stores.length > 1 ? (
          <details className="-mt-2 mb-4 px-1 text-sm">
            <summary className="cursor-pointer font-semibold text-muted">
              Switch store ({stores.length})
            </summary>
            <div className="mt-2 grid gap-1">
              {stores.map((s) => (
                <a
                  key={s.id}
                  href={`/dashboard/switch?store=${s.id}`}
                  aria-current={s.id === store.id}
                  className="truncate rounded-lg px-2.5 py-2 font-semibold hover:bg-sub aria-[current=true]:bg-navy-select"
                >
                  {s.name}
                </a>
              ))}
            </div>
          </details>
        ) : null}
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
          <a href="/account" className="flex min-w-0 flex-1 items-center gap-3" title="Your profile">
            {user.avatarUrl ? (
              // biome-ignore lint/performance/noImgElement: small avatar
              <img
                src={user.avatarUrl.replace("/image/upload/", "/image/upload/c_fill,g_face,w_72,h_72/")}
                alt=""
                className="size-9 flex-none rounded-full object-cover"
              />
            ) : (
              <span className="grid size-9 flex-none place-items-center rounded-full bg-navy text-xs font-bold text-white">
                {initials}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <b className="block truncate text-sm">
                {[user.firstName, user.lastName].filter(Boolean).join(" ") || "Add your name"}
              </b>
              <small className="block truncate text-xs text-muted">Your profile</small>
            </span>
          </a>
          <ThemeMenu up />
          <form action={signOut}>
            <button type="submit" className="text-xs font-semibold text-muted hover:text-ink">
              Log out
            </button>
          </form>
        </div>
      </aside>
      <div className="min-w-0 pb-24 lg:pb-0">
        <header className="flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-2 lg:hidden">
          <span className="flex min-w-0 items-center gap-2 font-extrabold">
            <LogoMark /> <span className="truncate">{store.name}</span>
          </span>
          <ThemeMenu />
        </header>
        {stores.length > 1 ? (
          <nav
            className="flex gap-2 overflow-x-auto border-b border-line bg-surface px-4 py-2 lg:hidden"
            aria-label="Your stores"
          >
            {stores.map((s) => (
              <a
                key={s.id}
                href={`/dashboard/switch?store=${s.id}`}
                aria-current={s.id === store.id}
                className="flex-none rounded-full border border-line px-3 py-1 text-[13px] font-semibold aria-[current=true]:border-navy aria-[current=true]:bg-navy-select"
              >
                {s.name}
              </a>
            ))}
          </nav>
        ) : null}
        {children}
      </div>
      <DashNav mobile />
    </div>
  );
}
