"use client";

import { cn } from "@sabicart/ui";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { btn, Field, Input } from "@/components/ui";
import { shrinkImage } from "@/lib/shrink-image";
import { avatarTicket, saveProfile } from "./actions";

export function ProfileForm(p: {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  avatarUrl: string | null;
  admin: boolean;
}) {
  const router = useRouter();
  const [avatar, setAvatar] = useState(p.avatarUrl);
  const [up, setUp] = useState(false);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const initials = `${p.firstName[0] ?? ""}${p.lastName[0] ?? ""}`.toUpperCase() || p.email[0]?.toUpperCase();

  async function upload(file: File) {
    setUp(true);
    setMsg(null);
    try {
      const t = await avatarTicket();
      if (!t.ok) throw new Error(t.error);
      const f = await shrinkImage(file);
      const fd = new FormData();
      for (const [k, v] of Object.entries(t.ticket.fields)) fd.append(k, String(v));
      fd.append("file", f);
      const r = await fetch(t.ticket.url, { method: "POST", body: fd });
      const j = (await r.json()) as { secure_url?: string };
      if (!r.ok || !j.secure_url) throw new Error("The photo didn't upload. Try again.");
      setAvatar(j.secure_url);
    } catch (e) {
      setMsg({ t: (e as Error).message, ok: false });
    } finally {
      setUp(false);
    }
  }

  return (
    <form
      className="grid gap-4 rounded-card border border-line bg-surface p-5"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        start(async () => {
          const r = await saveProfile({
            firstName: String(f.get("first")),
            lastName: String(f.get("last")),
            phone: String(f.get("phone") ?? ""),
            avatarUrl: avatar,
          });
          setMsg(r.ok ? { t: "Profile saved", ok: true } : { t: r.error, ok: false });
          if (r.ok) router.refresh();
        });
      }}
    >
      <div className="flex items-center gap-4">
        {avatar ? (
          // biome-ignore lint/performance/noImgElement: small avatar
          <img
            src={avatar.replace("/image/upload/", "/image/upload/c_fill,g_face,w_160,h_160/")}
            alt=""
            className="size-20 rounded-full object-cover"
          />
        ) : (
          <span className="grid size-20 place-items-center rounded-full bg-navy text-xl font-bold text-white">
            {initials}
          </span>
        )}
        <div className="grid gap-1">
          <label className={cn(btn.ghost, "cursor-pointer")}>
            {up ? "Uploading…" : avatar ? "Change photo" : "Add profile photo"}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
            />
          </label>
          <small className="text-[13px] text-muted">
            A clear photo of your face. Needed before your first payout.
          </small>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="First name" htmlFor="first">
          <Input id="first" name="first" defaultValue={p.firstName} autoComplete="given-name" />
        </Field>
        <Field label="Last name" htmlFor="last">
          <Input id="last" name="last" defaultValue={p.lastName} autoComplete="family-name" />
        </Field>
        <Field
          label="Phone number"
          htmlFor="phone"
          hint="Checking your phone by WhatsApp or SMS is coming soon."
        >
          <Input id="phone" name="phone" defaultValue={p.phone} inputMode="tel" autoComplete="tel" />
        </Field>
        <Field label="Email" hint="You log in with this" htmlFor="email">
          <Input id="email" value={p.email} disabled />
        </Field>
      </div>
      <p className="text-[13px] text-muted">
        Use the name on your bank account. KobaCart Pay checks that your payout account is in this name.
        {p.admin ? " As a KobaCart admin, this check is skipped on your own test stores." : ""}
      </p>
      {msg ? (
        <p className={cn("text-sm font-semibold", msg.ok ? "text-emerald-deep" : "text-red-700")}>{msg.t}</p>
      ) : null}
      <button type="submit" className={cn(btn.primary, "justify-self-start")} disabled={pending || up}>
        {pending ? "Saving…" : "Save profile"}
      </button>
    </form>
  );
}
