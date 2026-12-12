import type { Metadata } from "next";
import { SoonPage } from "../soon";

export const metadata: Metadata = { title: "POS mode" };

export default function Pos() {
  return (
    <SoonPage
      path="/dashboard/pos"
      feature="pos"
      title="POS mode"
      heading="POS mode for your physical shop"
      text="Sell in person from your phone or tablet. Stock stays in sync with your online store."
    />
  );
}
