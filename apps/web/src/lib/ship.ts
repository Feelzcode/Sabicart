export function shipLine(s: {
  method: string;
  carrier?: string | null;
  contact?: string | null;
  eta?: string | null;
}) {
  if (s.method === "PICKUP") return "Ready for pickup";
  const who = s.method === "RIDER" ? `Rider${s.carrier ? `: ${s.carrier}` : ""}` : s.carrier || "Waybill";
  return [who, s.contact, s.eta ? `arrives ${s.eta.toLowerCase()}` : ""].filter(Boolean).join(" · ");
}
