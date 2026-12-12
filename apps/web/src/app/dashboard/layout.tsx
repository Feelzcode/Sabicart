import { redirect } from "next/navigation";
import { storeUrl } from "@/lib/store-url";
import { isAdminEmail } from "@/server/admin";
import { getMyStores, getPrimaryStore, requireUser } from "@/server/session";
import { DashShell } from "./shell";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/dashboard");
  const store = await getPrimaryStore(user.id);
  if (!store) redirect("/onboarding");
  const stores = await getMyStores(user.id);
  const url = storeUrl(store.slug);
  return (
    <DashShell
      store={{ id: store.id, name: store.name, logo: store.logoUrl }}
      stores={stores.map((s) => ({ id: s.id, name: s.name, logo: s.logoUrl }))}
      url={url}
      host={url.replace(/^https?:\/\//, "").replace(/^www\./, "")}
      admin={isAdminEmail(user.email)}
    >
      {children}
    </DashShell>
  );
}
