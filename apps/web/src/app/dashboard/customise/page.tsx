import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { readLook } from "@/lib/look";
import { storeUrl } from "@/lib/store-url";
import { TEMPLATES, tierOf } from "@/lib/templates";
import { planFor } from "@/server/plan";
import { getPrimaryStore, requireUser } from "@/server/session";
import { getTemplateRules } from "@/server/settings";
import { CustomiseForm } from "./customise-form";

export const metadata: Metadata = { title: "Customise store" };
export const dynamic = "force-dynamic";

export default async function Customise() {
  const user = await requireUser("/dashboard/customise");
  const store = await getPrimaryStore(user.id);
  if (!store) redirect("/onboarding");
  const rules = await getTemplateRules();
  const plan = await planFor(store.ownerId);
  return (
    <CustomiseForm
      store={{
        slug: store.slug,
        url: storeUrl(store.slug),
        templateId: store.templateId,
        name: store.name,
        tagline: store.description ?? "",
        logoUrl: store.logoUrl,
        whatsapp: store.whatsapp ?? "",
      }}
      look={readLook(store.theme)}
      growth={plan !== "STARTER"}
      templates={TEMPLATES.filter((t) => rules[t.id]?.on !== false).map((t) => ({
        id: t.id,
        name: t.name,
        look: t.look,
        paid: tierOf(t.id, rules) === "paid",
      }))}
    />
  );
}
