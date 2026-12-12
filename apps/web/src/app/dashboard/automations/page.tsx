import type { Metadata } from "next";
import { SoonPage } from "../soon";

export const metadata: Metadata = { title: "Automations" };

export default function Automations() {
  return (
    <SoonPage
      path="/dashboard/automations"
      feature="automations"
      title="Automations"
      heading="Social automations"
      text="Connect Instagram, WhatsApp and TikTok. When someone comments a keyword, they get your product link in their DMs automatically."
    />
  );
}
