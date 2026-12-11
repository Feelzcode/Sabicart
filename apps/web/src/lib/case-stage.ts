/** Case stage names and colours, shared by buyer, seller and admin screens. */
export type Side = "BUYER" | "SELLER" | "ADMIN";

const STAGE: Record<string, { b: string; s: string; tone: string }> = {
  OPEN: { b: "Waiting for the seller", s: "Reply to the buyer", tone: "bg-amber-100 text-amber-900" },
  OFFERED: { b: "The seller offered a fix", s: "Offer sent", tone: "bg-blue-100 text-blue-900" },
  DECLINED: { b: "You declined the offer", s: "Offer declined", tone: "bg-amber-100 text-amber-900" },
  ESCALATED: {
    b: "KobaCart is reviewing",
    s: "KobaCart is reviewing",
    tone: "bg-violet-100 text-violet-900",
  },
  REFUND: { b: "Resolved: refund", s: "Resolved: refund", tone: "bg-emerald-100 text-emerald-900" },
  REPLACEMENT: {
    b: "Resolved: replacement",
    s: "Resolved: replacement",
    tone: "bg-emerald-100 text-emerald-900",
  },
  SELLER_WON: { b: "Closed", s: "Decided in your favour", tone: "bg-slate-200 text-slate-800" },
  WITHDRAWN: { b: "Closed", s: "Closed by the buyer", tone: "bg-slate-200 text-slate-800" },
};
export const stageLabel = (stage: string, side: Side) =>
  side === "BUYER" ? (STAGE[stage]?.b ?? stage) : (STAGE[stage]?.s ?? stage);
export const stageTone = (stage: string) => STAGE[stage]?.tone ?? "bg-slate-200";
