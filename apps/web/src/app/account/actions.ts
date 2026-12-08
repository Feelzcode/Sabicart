"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/server/db";
import { requireUser } from "@/server/session";
import { isOurImage, storageReady, uploadTicket } from "@/server/storage";

export async function avatarTicket() {
  const user = await requireUser("/account");
  if (!storageReady()) return { ok: false as const, error: "Photo uploads aren't switched on yet." };
  return { ok: true as const, ticket: uploadTicket(`sabicart/avatars/${user.id}`) };
}

const Input = z.object({
  firstName: z.string().trim().min(1, "Add your first name").max(60),
  lastName: z.string().trim().min(1, "Add your last name").max(60),
  phone: z.string().trim().max(20).optional().default(""),
  avatarUrl: z.string().max(500).nullable(),
});

export async function saveProfile(
  raw: z.input<typeof Input>,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await requireUser("/account");
  const p = Input.safeParse(raw);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Please check your details" };
  if (p.data.avatarUrl && !isOurImage(p.data.avatarUrl))
    return { ok: false, error: "That photo didn't upload. Try again." };
  await getDb().user.update({
    where: { id: user.id },
    data: {
      firstName: p.data.firstName,
      lastName: p.data.lastName,
      phone: p.data.phone || null,
      avatarUrl: p.data.avatarUrl,
    },
  });
  revalidatePath("/", "layout");
  return { ok: true };
}
