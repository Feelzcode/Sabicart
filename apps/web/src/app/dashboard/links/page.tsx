import type { Metadata } from "next";
import { SoonPage } from "../soon";

export const metadata: Metadata = { title: "Link in bio" };

export default function Links() {
  return (
    <SoonPage
      path="/dashboard/links"
      feature="links"
      title="Link in bio"
      heading="Your link-in-bio page"
      text="One link for your Instagram and TikTok bio, with your featured products and buttons buyers can pay from right on the page."
    />
  );
}
