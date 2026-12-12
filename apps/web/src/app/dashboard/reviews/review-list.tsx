"use client";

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
  order: string;
  reply: string;
  status: string;
  reported: boolean;
  autoFlag: boolean;
  hiddenReason: string;
  date: string;
};

export function Stars({ n }: { n: number }) {
  const r = Math.round(n);
  return (
    <span className="text-[#F59E0B]" role="img" aria-label={`${n} out of 5`}>
      {"★".repeat(r)}
      <i className="not-italic text-[#D1D5DB]">{"★".repeat(5 - r)}</i>
    </span>
  );
}

const ob4 =
  "inline-flex h-[42px] items-center rounded-xl border-[1.5px] border-line bg-surface px-3.5 text-sm font-bold text-ink transition hover:border-ink";
const lnkb = "border-0 bg-transparent p-1.5 text-sm font-bold text-emerald underline underline-offset-[3px]";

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
  const flagged = r.reported || r.autoFlag;
  return (
    <article className="mb-2.5 grid gap-1.5 rounded-[14px] border border-line bg-surface p-3.5">
      <div className="flex flex-wrap items-center gap-2">
        <b>{r.who}</b>
        <Stars n={r.stars} />
        <span className="text-xs font-bold text-[#047857]">✓ Verified purchase</span>
        <small className="ml-auto text-[12.5px] text-muted">
          {r.date}
          {r.order ? ` · #${r.order}` : ""}
        </small>
      </div>
      {r.product ? <p className="m-0 text-[13px] text-muted">{r.product}</p> : null}
      <p className="m-0 text-[12.5px] text-muted">
        Seller {r.seller}★ · Delivery {r.delivery}★
      </p>
      {r.text ? <p className="m-0">{r.text}</p> : null}
      {r.photo ? (
        // biome-ignore lint/performance/noImgElement: review photo
        <img src={r.photo} alt="Sent by the buyer" className="size-16 rounded-[10px] object-cover" />
      ) : null}
      {r.status !== "VISIBLE" ? (
        <span className="justify-self-start rounded-lg bg-sub px-2.5 py-1 text-[12.5px] font-semibold">
          {r.status === "HIDDEN" ? "Hidden by KobaCart" : "Being checked by KobaCart"}
          {r.hiddenReason ? ` · ${r.hiddenReason}` : ""}
        </span>
      ) : flagged ? (
        <span className="justify-self-start rounded-lg bg-[#FEF3C7] px-[9px] py-1 text-[12.5px] font-semibold text-[#92400E]">
          ⚠ {r.reported ? "You reported this" : "Flagged by our language filter"} · waiting for KobaCart
        </span>
      ) : null}
      {r.reply && mode !== "reply" ? (
        <div className="rounded-[10px] bg-sub px-3 py-2.5 text-sm">
          <small className="mb-0.5 block text-xs font-semibold text-muted">Your public reply</small>
          {r.reply}
        </div>
      ) : null}
      {mode ? (
        <div className="grid gap-2">
          <textarea
            rows={3}
            maxLength={mode === "reply" ? 500 : 600}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="w-full rounded-xl border-[1.5px] border-line bg-canvas px-3.5 py-3 text-[15px]"
            placeholder={
              mode === "reply"
                ? "Thank them, or explain what you've done to fix it"
                : "Why does this review break the rules?"
            }
            aria-label={mode === "reply" ? "Reply" : "Reason"}
          />
          {mode === "reply" ? (
            <small className="text-muted">
              Everyone who sees this review on your store will see your reply.
            </small>
          ) : null}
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
        <div className="flex items-center gap-3">
          <button
            type="button"
            className={ob4}
            onClick={() => {
              setText(r.reply);
              setMode("reply");
            }}
          >
            {r.reply ? "Edit reply" : "Reply publicly"}
          </button>
          {!flagged ? (
            <button
              type="button"
              className={lnkb}
              onClick={() => {
                setText("");
                setMode("report");
              }}
            >
              Report review
            </button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

const FILTERS: [string, string, (r: Rv) => boolean][] = [
  ["all", "All", () => true],
  ["reply", "Awaiting reply", (r) => !r.reply && !r.reported && !r.autoFlag],
  ["flag", "Reported", (r) => r.reported || r.autoFlag],
  ["five", "5 stars", (r) => r.stars === 5],
  ["low", "1–2 stars", (r) => r.stars <= 2],
];

export function ReviewList({ reviews }: { reviews: Rv[] }) {
  const [f, setF] = useState("all");
  const n = reviews.length;
  const avg = n ? reviews.reduce((a, r) => a + r.stars, 0) / n : 0;
  const cnt = (k: number) => reviews.filter((r) => r.stars === k).length;
  const pick = FILTERS.find((x) => x[0] === f)?.[2] ?? (() => true);
  const rows = reviews.filter(pick);
  return (
    <div className="grid items-start gap-4 min-[861px]:grid-cols-[260px_minmax(0,1fr)]">
      <section className="grid justify-items-start gap-1.5 rounded-2xl border border-line bg-surface p-4 lg:p-5">
        <b className="text-[40px] leading-none">{n ? avg.toFixed(1) : "–"}</b>
        <Stars n={avg} />
        <small className="text-muted">
          {n} review{n === 1 ? "" : "s"} · all verified purchases
        </small>
        <div className="mt-1.5 grid w-full gap-[5px]">
          {[5, 4, 3, 2, 1].map((k) => (
            <div
              key={k}
              className="grid grid-cols-[28px_1fr_24px] items-center gap-2 text-[12.5px] text-muted"
            >
              <span>{k}★</span>
              <i className="h-[7px] overflow-hidden rounded-[9px] bg-sub">
                <em
                  className="block h-full bg-[#F59E0B]"
                  style={{ width: `${n ? (cnt(k) / n) * 100 : 0}%` }}
                />
              </i>
              <span>{cnt(k)}</span>
            </div>
          ))}
        </div>
      </section>
      <div>
        <div className="mb-3 flex gap-2 rounded-xl bg-[#FFF7E6] px-3 py-[11px] text-[13.5px] text-[#1F2937]">
          🔒{" "}
          <span>
            Reviews can&apos;t be deleted. Your public replies show on your store. Report a review if it
            breaks the{" "}
            <a className="underline" href="/legal#reviews">
              review rules
            </a>
            .
          </span>
        </div>
        <div className="mb-3 flex flex-wrap gap-1.5">
          {FILTERS.map(([k, label, fn]) => (
            <button
              key={k}
              type="button"
              aria-pressed={f === k}
              onClick={() => setF(k)}
              className="h-9 rounded-[10px] border-[1.5px] border-line bg-canvas px-3 text-[13px] font-bold transition aria-pressed:border aria-pressed:border-navy-line aria-pressed:bg-navy-select"
            >
              {k === "all" || k === "reply" || k === "flag"
                ? `${label} (${reviews.filter(fn).length})`
                : label}
            </button>
          ))}
        </div>
        {rows.length ? (
          rows.map((r) => <Item key={r.id} r={r} />)
        ) : (
          <p className="text-sm text-muted">
            {n ? "No reviews here." : "No reviews yet. Buyers can review once their order is delivered."}
          </p>
        )}
      </div>
    </div>
  );
}
