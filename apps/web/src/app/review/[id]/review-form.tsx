"use client";

import { cn } from "@sabicart/ui";
import { useState, useTransition } from "react";
import { buyerPhotoUpload } from "@/app/track/actions";
import { PhotoPicker } from "@/components/photo-picker";
import { btn } from "@/components/ui";
import { sendReview } from "./actions";

function Stars({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <fieldset className="grid gap-1">
      <legend className="text-sm font-bold">{label}</legend>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
            aria-pressed={value >= n}
            onClick={() => onChange(n)}
            className={cn("text-3xl leading-none", value >= n ? "text-amber-400" : "text-slate-300")}
          >
            ★
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function ReviewForm({
  id,
  k,
  store,
  reference,
  items,
  state,
}: {
  id: string;
  k: string;
  store: string;
  reference: string;
  items: string;
  state: "new" | "done" | "early";
}) {
  const [pending, start] = useTransition();
  const [r, setR] = useState({ rating: 0, sellerRating: 0, deliveryRating: 0 });
  const [body, setBody] = useState("");
  const [photo, setPhoto] = useState<string[]>([]);
  const [err, setErr] = useState("");
  const [sent, setSent] = useState(state === "done");
  return (
    <section className="grid w-full max-w-[520px] gap-4 rounded-[20px] border border-line bg-surface p-5 sm:p-6">
      {sent ? (
        <div className="grid justify-items-center gap-2 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-emerald-100 text-2xl text-emerald-700">
            ✓
          </span>
          <h1 className="text-xl font-extrabold">Thanks for your review</h1>
          <p className="text-sm text-muted">It helps other buyers shop with {store}.</p>
        </div>
      ) : state === "early" ? (
        <p className="text-center text-muted">You can review this order once it’s been delivered.</p>
      ) : (
        <>
          <div>
            <h1 className="text-xl font-extrabold">How was your order from {store}?</h1>
            <p className="text-sm text-muted">
              {reference} · {items}
            </p>
          </div>
          <Stars label="Your order overall" value={r.rating} onChange={(n) => setR({ ...r, rating: n })} />
          <Stars
            label="The seller"
            value={r.sellerRating}
            onChange={(n) => setR({ ...r, sellerRating: n })}
          />
          <Stars
            label="Delivery"
            value={r.deliveryRating}
            onChange={(n) => setR({ ...r, deliveryRating: n })}
          />
          <label className="block text-sm font-bold">
            Tell other buyers <span className="font-normal text-muted">optional</span>
            <textarea
              rows={3}
              maxLength={800}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="mt-1 w-full rounded-xl border border-line p-3 text-[15px] font-normal"
              placeholder="What did you like? Anything they could do better?"
            />
          </label>
          <div>
            <b className="text-sm">
              Photo <span className="font-normal text-muted">optional</span>
            </b>
            <div className="mt-1">
              <PhotoPicker
                value={photo}
                onChange={setPhoto}
                max={1}
                getTicket={() => buyerPhotoUpload(id, k)}
              />
            </div>
          </div>
          {err ? (
            <p className="text-sm font-semibold text-red-700" role="alert">
              {err}
            </p>
          ) : null}
          <button
            type="button"
            className={cn(btn.primary, "w-full")}
            disabled={pending || !r.rating || !r.sellerRating || !r.deliveryRating}
            onClick={() =>
              start(async () => {
                setErr("");
                const x = await sendReview(id, k, { ...r, body, photoUrl: photo[0] ?? null });
                if (!x.ok) return setErr(x.error ?? "Try again");
                setSent(true);
              })
            }
          >
            {pending ? "Sending…" : "Post review"}
          </button>
          <p className="text-center text-[12px] text-muted">
            Your first name and last initial are shown. Reviews must be honest and about this order.
          </p>
        </>
      )}
    </section>
  );
}
