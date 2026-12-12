import type { Metadata } from "next";
import { SoonPage } from "../soon";

export const metadata: Metadata = { title: "AI Studio" };

export default function Studio() {
  return (
    <SoonPage
      path="/dashboard/studio"
      feature="studio"
      title="AI Studio"
      heading="AI photo studio"
      text="Make your real product photos look like a studio shoot: clean background, better light, sharper colours. We improve your photos; we never invent products."
    />
  );
}
