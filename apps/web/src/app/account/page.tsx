import type { Metadata } from "next";
import { isAdminEmail } from "@/server/admin-emails";
import { getPrimaryStore, requireUser } from "@/server/session";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Your profile" };

export default async function Account() {
  const user = await requireUser("/account");
  const admin = isAdminEmail(user.email);
  const store = await getPrimaryStore(user.id);
  return (
    <main className="mx-auto grid max-w-2xl gap-4 p-5 sm:p-8">
      <nav className="flex gap-4 text-sm font-semibold text-muted">
        {store ? <a href="/dashboard">← Seller dashboard</a> : null}
        {admin ? <a href="/admin">← Admin</a> : null}
      </nav>
      <h1 className="text-[28px] font-extrabold tracking-tight sm:text-3xl">Your profile</h1>
      <ProfileForm
        firstName={user.firstName}
        lastName={user.lastName}
        phone={user.phone ?? ""}
        email={user.email}
        avatarUrl={user.avatarUrl}
        admin={admin}
      />
    </main>
  );
}
