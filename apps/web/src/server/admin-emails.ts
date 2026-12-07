import "server-only";
import { env } from "@/env";

/** ADMIN_EMAILS may be separated by commas, spaces or new lines. */
export const isAdminEmail = (email: string) =>
  env()
    .ADMIN_EMAILS.split(/[\s,;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .includes(email.trim().toLowerCase());
