"use client";

import { useState } from "react";

type Ticket = { url: string; fields: Record<string, string> } | null;

/** Up to `max` photos, uploaded straight to storage with a short-lived signature. */
export function PhotoPicker({
  value,
  onChange,
  getTicket,
  max = 3,
  label = "Add photo",
}: {
  value: string[];
  onChange: (v: string[]) => void;
  getTicket: () => Promise<{ ticket: Ticket }>;
  max?: number;
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function add(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setErr("");
    const out = [...value];
    try {
      for (const f of Array.from(files).slice(0, max - value.length)) {
        if (!f.type.startsWith("image/")) throw new Error("Photos only, please.");
        if (f.size > 8_000_000) throw new Error("That photo is too big (8 MB max).");
        const { ticket } = await getTicket();
        if (!ticket)
          throw new Error("Photo uploads aren't available yet. You can still send without photos.");
        const fd = new FormData();
        for (const [a, b] of Object.entries(ticket.fields)) fd.append(a, b);
        fd.append("file", f);
        const res = await fetch(ticket.url, { method: "POST", body: fd });
        const j = (await res.json()) as { secure_url?: string };
        if (!res.ok || !j.secure_url) throw new Error("A photo didn't upload. Please try again.");
        out.push(j.secure_url);
      }
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      onChange(out);
      setBusy(false);
    }
  }
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {value.map((u) => (
          <span key={u} className="relative">
            {/* biome-ignore lint/performance/noImgElement: user photo */}
            <img src={u} alt="" className="size-16 rounded-lg border border-line object-cover" />
            <button
              type="button"
              aria-label="Remove photo"
              className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-slate-900 text-xs text-white"
              onClick={() => onChange(value.filter((x) => x !== u))}
            >
              ×
            </button>
          </span>
        ))}
        {value.length < max ? (
          <label className="grid size-16 cursor-pointer place-items-center rounded-lg border border-dashed border-line text-center text-[11px] font-semibold text-muted">
            {busy ? "Uploading…" : `+ ${label}`}
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              disabled={busy}
              onChange={(e) => {
                void add(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        ) : null}
      </div>
      {err ? <p className="mt-1 text-sm font-semibold text-red-700">{err}</p> : null}
    </div>
  );
}
