import "server-only";
import { notFound } from "next/navigation";
import { env } from "@/env";
import { getCurrentUser, requireUser } from "./session";

const admins = () =>
  env()
    .ADMIN_EMAILS.split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

export const isAdminEmail = (email: string) => admins().includes(email.toLowerCase());

export async function isAdmin(): Promise<boolean> {
  const u = await getCurrentUser();
  return Boolean(u && isAdminEmail(u.email));
}

/** Admin pages show "not found" to everyone else, so the area isn't advertised. */
export async function requireAdmin() {
  const user = await requireUser("/admin");
  if (!isAdminEmail(user.email)) notFound();
  return user;
}
