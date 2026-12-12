"use server";

import { revalidatePath } from "next/cache";
import { POLICY_VERSION } from "@/lib/legal";
import { getDb } from "@/server/db";
import { requireUser } from "@/server/session";

export async function agree(): Promise<{ ok: boolean }> {
  const user = await requireUser("/dashboard/settings/policies");
  await getDb().user.update({
    where: { id: user.id },
    data: { policyAcceptedAt: new Date(), policyVersion: POLICY_VERSION },
  });
  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/trust");
  return { ok: true };
}
