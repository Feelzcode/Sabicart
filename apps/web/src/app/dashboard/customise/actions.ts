"use server";

import { type CountryCode, toE164 } from "@sabicart/core";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { coverFree, LookSchema, TC } from "@/lib/look";
import { TEMPLATES, tierOf } from "@/lib/templates";
import { getDb } from "@/server/db";
import { planFor } from "@/server/plan";
import { getPrimaryStore, requireUser } from "@/server/session";
import { getTemplateRules } from "@/server/settings";
import { isOurImage, storageReady, uploadTicket } from "@/server/storage";

export async function customiseTicket() {
  const user = await requireUser("/dashboard/customise");
  const store = await getPrimaryStore(user.id);
  if (!store) return { ok: false as const, error: "Set up your store first." };
  if (!storageReady()) return { ok: false as const, error: "Photo uploads aren't switched on yet." };
  return { ok: true as const, ticket: uploadTicket(`sabicart/stores/${store.id}/look`) };
}

const Input = z.object({
  templateId: z.string(),
  name: z.string().trim().min(2, "Your store name is too short").max(60),
  tagline: z.string().trim().max(70).optional().default(""),
  logoUrl: z.string().max(600).nullable(),
  whatsapp: z.string().trim().max(20).optional().default(""),
  look: LookSchema,
});

export async function saveCustomise(
  raw: z.input<typeof Input>,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await requireUser("/dashboard/customise");
  const store = await getPrimaryStore(user.id);
  if (!store) return { ok: false, error: "Set up your store first." };
  const p = Input.safeParse(raw);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Please check your changes" };
  const d = p.data;

  const tpl = TEMPLATES.find((t) => t.id === d.templateId);
  const rules = await getTemplateRules();
  if (!tpl || !TC[tpl.id] || rules[tpl.id]?.on === false)
    return { ok: false, error: "That template isn't available." };
  const plan = await planFor(store.ownerId);
  const starter = plan === "STARTER";
  if (tpl.id !== store.templateId) {
    const { ownedTemplates } = await import("@/server/billing");
    const { templateAccess } = await import("@sabicart/core");
    const tier = tierOf(tpl.id, rules);
    const a = templateAccess(tier, plan, (await ownedTemplates(store.ownerId)).includes(tpl.id));
    if (a === "buy" || a === "upgrade")
      return {
        ok: false,
        error:
          a === "buy"
            ? `${tpl.name} isn't on your plan yet. Buy it in the template market or upgrade to publish it.`
            : `${tpl.name} comes with Pro Brand. Upgrade to publish it.`,
      };
  }
  const tc = TC[tpl.id];
  const look = d.look;
  if (starter && look.font && look.font !== "own")
    return { ok: false, error: "Extra font styles are on the Growth plan." };
  if (
    starter &&
    look.acc &&
    ![
      tc?.own,
      "#13332B",
      "#C2643F",
      "#1B2A5E",
      "#5E2B4F",
      "#4B5563",
      "#1FD17A",
      "#FF7A59",
      "#38BDF8",
      "#F472B6",
      "#C9A56A",
    ].some((c) => c?.toLowerCase() === look.acc?.toLowerCase())
  )
    return { ok: false, error: "Any colour is on the Growth plan. Pick one of the colours shown." };
  if (look.font && !tc?.fonts.some((f) => f[0] === look.font)) delete look.font;
  if (starter && look.cover && !coverFree(look.cover, tpl.id))
    return { ok: false, error: "That share cover style is on the Growth plan." };
  if (look.hero?.img && !isOurImage(look.hero.img))
    return { ok: false, error: "That banner photo didn't upload. Try again." };
  if (d.logoUrl && !isOurImage(d.logoUrl)) return { ok: false, error: "That logo didn't upload. Try again." };

  await getDb().store.update({
    where: { id: store.id },
    data: {
      name: d.name,
      description: d.tagline || null,
      logoUrl: d.logoUrl,
      whatsapp: d.whatsapp ? toE164(store.country as CountryCode, d.whatsapp) : store.whatsapp,
      templateId: tpl.id,
      theme: look,
    },
  });
  await getDb()
    .auditLog.create({
      data: { storeId: store.id, userId: user.id, action: "store.customised", meta: { templateId: tpl.id } },
    })
    .catch(() => undefined);
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}
