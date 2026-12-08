import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { storeUrl } from "@/lib/store-url";
import { planFor } from "@/server/plan";
import { getPrimaryStore, requireUser } from "@/server/session";
import { getTemplateRules } from "@/server/settings";
import { OnboardingForm } from "./onboarding-form";

export const metadata: Metadata = { title: "Set up your store" };

export default async function OnboardingPage() {
  const user = await requireUser("/onboarding");
  if (await getPrimaryStore(user.id)) redirect("/dashboard");
  return (
    <OnboardingForm
      firstName={user.firstName}
      lastName={user.lastName}
      linkPattern={storeUrl("{slug}")}
      templateRules={await getTemplateRules()}
      paidTemplatesOk={(await planFor(user.id)) !== "STARTER"}
    />
  );
}
