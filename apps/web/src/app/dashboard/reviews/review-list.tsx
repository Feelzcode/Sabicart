"use client";

import { cn } from "@sabicart/ui";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { btn } from "@/components/ui";
import { reply, report } from "./actions";

type Rv = {
  id: string;
  who: string;
  stars: number;
  seller: number;
  delivery: number;
  text: string;
  photo: string | null;
  product: string;
  reply: string;
  status: string;
  reported: boolean;
  hiddenReason: string;
  date: string;
};

const stars = (n: number) => "★★★★★".slice(0, n) + "☆☆☆☆☆".slice(0, 5 - n);

function Item({ r }: { r: Rv }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [mode, setMode] = useState<null | "reply" | "report">(null);
  const [text, setText] = useState(r.reply);
  const [err, setErr] = useState("");
  const go = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      setErr("");
      const x = await fn();
      if (!x.ok) return setErr(x.error ?? "Try again");
      setMode(null);
      router.refresh();
    });
  return (
    <li className="grid gap-2 rounded-card border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span>
          <b className="text-amber-500">{stars(r.stars)}</b> <b>{r.who}</b>
          <small className="text-muted">
            {" "}
            · {r.date}
            {r.product ? ` · ${r.product}` : ""}
          </small>
        </span>
        {r.status !== "VISIBLE" ? (
          <span className="rounded-lg bg-slate-200 px-2 py-0.5 text-xs font-bold">
            {r.status === "HIDDEN" ? "Hidden by KobaCart" : "Being checked"}
          </span>
        ) : r.reported ? (
          <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">
            Reported
          </span>
        ) : null}
      </div>
      <small className="text-muted">
        Seller {r.seller}★ · Delivery {r.delivery}★
      </small>
      {r.text ? <p className="text-[15px]">{r.text}</p> : null}
      {r.photo ? (
        // biome-ignore lint/performance/noImgElement: review photo
        <img src={r.photo} alt="" className="size-24 rounded-lg border border-line object-cover" />
      ) : null}
      {r.hiddenReason ? <small className="text-muted">Reason: {r.hiddenReason}</small> : null}
      {r.reply && mode !== "reply" ? (
        <div className="rounded-lg bg-sub p-3 text-sm">
          <b>Your reply</b>
          <p>{r.reply}</p>
        </div>
      ) : null}
      {mode ? (
        <div className="grid gap-2">
          <textarea
            rows={2}
            maxLength={600}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="w-full rounded-xl border border-line p-3 text-[15px]"
            placeholder={
              mode === "reply" ? "Thank them or explain, politely" : "Why does this review break the rules?"
            }
            aria-label={mode === "reply" ? "Reply" : "Reason"}
          />
          {err ? <p className="text-sm font-semibold text-red-700">{err}</p> : null}
          <div className="flex gap-2">
            <button
              type="button"
              className={btn.primary}
              disabled={pending}
              onClick={() => go(() => (mode === "reply" ? reply(r.id, text) : report(r.id, text)))}
            >
              {mode === "reply" ? "Post reply" : "Send to KobaCart"}
            </button>
            <button type="button" className={btn.ghost} onClick={() => setMode(null)}>
              Cancel
            </button>
          </div>
        </div>
      ) : r.status === "VISIBLE" ? (
        <div className="flex gap-2">
          <button
            type="button"
            className={cn(btn.ghost, "text-sm")}
            onClick={() => {
              setText(r.reply);
              setMode("reply");
            }}
          >
            {r.reply ? "Edit reply" : "Reply"}
          </button>
          {!r.reported ? (
            <button
              type="button"
              className={cn(btn.ghost, "text-sm")}
              onClick={() => {
                setText("");
                setMode("report");
              }}
            >
              Report
            </button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

export function ReviewList({ reviews }: { reviews: Rv[] }) {
  return (
    <section className="grid gap-2">
      <h2 className="text-lg font-extrabold">Reviews ({reviews.length})</h2>
      {reviews.length ? (
        <ul className="grid gap-2">
          {reviews.map((r) => (
            <Item key={r.id} r={r} />
          ))}
        </ul>
      ) : (
        <p className="rounded-card border border-line bg-surface p-6 text-center text-muted">
          No reviews yet. Buyers can review once their order is delivered.
        </p>
      )}
      <p className="text-[13px] text-muted">
        Reports go to KobaCart. Only KobaCart can hide a review, and only if it breaks the{" "}
        <a className="underline" href="/legal#reviews">
          review rules
        </a>
        . A bad review that is honest stays up.
      </p>
    </section>
  );
}
