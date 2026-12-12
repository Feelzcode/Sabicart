"use client";

import { cn } from "@sabicart/ui";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { btn } from "@/components/ui";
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

  const ctl =
    "h-12 w-full rounded-xl border-[1.5px] border-line bg-canvas px-3.5 text-[15px] text-ink outline-none focus:border-emerald";
  const lbl = "mb-1.5 block text-[13.5px] font-bold";
  return (
    <form
      className="rounded-2xl border border-line bg-surface p-4 lg:p-5"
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
      <h3 className="text-lg font-extrabold">Profile</h3>
      <p className="mt-1.5 mb-4 text-sm text-muted">
        This is you, the person who runs the store. Buyers don&apos;t see this.
      </p>
      <div className="mb-[18px] flex items-center gap-4">
        {avatar ? (
          // biome-ignore lint/performance/noImgElement: small avatar
          <img
            src={avatar.replace("/image/upload/", "/image/upload/c_fill,g_face,w_160,h_160/")}
            alt=""
            className="size-[72px] flex-none rounded-full object-cover"
          />
        ) : (
          <span className="grid size-[72px] flex-none place-items-center rounded-full bg-navy text-2xl font-extrabold text-white">
            {initials}
          </span>
        )}
        <div>
          <label className="inline-flex h-[42px] cursor-pointer items-center rounded-xl border-[1.5px] border-line bg-surface px-3.5 text-sm font-bold text-ink transition hover:border-ink">
            {up ? "Uploading…" : avatar ? "Change photo" : "Upload photo"}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
            />
          </label>
          <small className="mt-1.5 block text-[13px] text-muted">
            A clear photo of your face. Needed before your first payout.
          </small>
        </div>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="mb-3.5">
          <label htmlFor="first" className={lbl}>
            First name
          </label>
          <input
            id="first"
            name="first"
            defaultValue={p.firstName}
            autoComplete="given-name"
            className={ctl}
          />
        </div>
        <div className="mb-3.5">
          <label htmlFor="last" className={lbl}>
            Last name
          </label>
          <input id="last" name="last" defaultValue={p.lastName} autoComplete="family-name" className={ctl} />
        </div>
      </div>
      <div className="mb-3.5">
        <label htmlFor="email" className={lbl}>
          Email
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <input id="email" value={p.email} readOnly className={cn(ctl, "flex-1 text-muted")} />
          <span className="flex-none rounded-[10px] bg-emerald/12 px-2.5 py-[5px] text-[12.5px] font-bold text-[#047857]">
            ✓ Verified
          </span>
        </div>
        <div className="mt-1.5 text-[13px] text-muted">You log in with this.</div>
      </div>
      <div className="mb-3.5">
        <label htmlFor="phone" className={lbl}>
          Phone (WhatsApp)
        </label>
        <input
          id="phone"
          name="phone"
          defaultValue={p.phone}
          inputMode="tel"
          autoComplete="tel"
          className={ctl}
        />
        <div className="mt-1.5 text-[13px] text-muted">
          Checking your phone by WhatsApp or SMS is coming soon.
        </div>
      </div>
      <p className="text-[13px] text-muted">
        Use the name on your bank account. KobaCart Pay checks that your payout account is in this name.
        {p.admin ? " As a KobaCart admin, this check is skipped on your own test stores." : ""}
      </p>
      <div className="mt-2 flex items-center justify-end gap-3 border-t border-line pt-4">
        {msg ? (
          <p className={cn("text-sm font-semibold", msg.ok ? "text-emerald-deep" : "text-red-700")}>
            {msg.t}
          </p>
        ) : null}
        <button type="submit" className={cn(btn.primary, "h-11")} disabled={pending || up}>
          {pending ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}
