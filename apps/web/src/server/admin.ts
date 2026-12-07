import "server-only";
import { notFound } from "next/navigation";
import { isAdminEmail } from "./admin-emails";
import { getCurrentUser, requireUser } from "./session";

export { isAdminEmail };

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
