"use client";

import { cn } from "@sabicart/ui";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { makeOffer, sellerMessage, sellerPhotoUpload, sellerStepIn } from "@/app/dashboard/problems/actions";
import { buyerDecides, buyerMessage, buyerStepIn } from "@/app/report/[id]/actions";
import { buyerPhotoUpload } from "@/app/track/actions";
import { PhotoPicker } from "@/components/photo-picker";
import { btn } from "@/components/ui";
import type { Side } from "@/lib/case-stage";
import { stageLabel, stageTone } from "@/lib/case-stage";
import type { CaseView } from "@/server/cases";

const WHO = { BUYER: "Buyer", SELLER: "Seller", KOBACART: "KobaCart" } as const;
const when = (s: string) =>
  new Date(s).toLocaleString("en-NG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export function CaseScreen({ c, side, k = "" }: { c: CaseView; side: Side; k?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [sheet, setSheet] = useState<null | "offer" | "step">(null);
  const [kind, setKind] = useState<"FULL" | "PARTIAL" | "REPLACEMENT">("FULL");
  const [amount, setAmount] = useState("");
  const [rep, setRep] = useState({ address: "", courier: "", eta: "" });
  const [note, setNote] = useState("");
  const [files, setFiles] = useState<string[]>([]);
  const [rider, setRider] = useState({ rider: "", phone: "" });
  const open = ["OPEN", "OFFERED", "DECLINED", "ESCALATED"].includes(c.stage);
  const talk = open && side !== "ADMIN";
  const canStep = ["OPEN", "OFFERED", "DECLINED"].includes(c.stage) && side !== "ADMIN";

  const go = (fn: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) =>
    start(async () => {
      setErr("");
      const r = await fn();
      if (!r.ok) return setErr(r.error ?? "Something went wrong. Please try again.");
      after?.();
      setSheet(null);
      router.refresh();
    });

  const refundNote =
    c.stage === "REFUND"
      ? c.refund === "REFUNDED"
        ? "The refund has been sent."
        : c.refund === "PROCESSING"
          ? "The refund is processing through Paystack. It can take a few working days to show."
          : c.refund === "FAILED"
            ? "Paystack couldn't send the refund yet. KobaCart has been told and will follow up."
            : c.refund === "SELLER_TO_REFUND"
              ? side === "SELLER"
                ? "The buyer paid you by direct transfer, so send the refund from your bank, then mark it sent on the Delivery page."
                : "You paid by direct transfer, so the seller sends the refund from their bank. You'll be asked to confirm when it arrives."
              : c.refund === "SELLER_SENT"
                ? "The seller says the refund was sent."
                : ""
      : "";

  return (
    <section className="grid w-full max-w-[620px] gap-4 rounded-[20px] border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight">
            {side === "BUYER" ? "Your report" : "Problem reported"} · {c.reference}
          </h1>
          <p className="text-sm text-muted">
            {c.store} · {c.items} · {c.totalText} · {c.pay}
          </p>
        </div>
        <span className={cn("rounded-lg px-2.5 py-1 text-xs font-bold", stageTone(c.stage))}>
          {stageLabel(c.stage, side)}
        </span>
      </div>

      <div className="rounded-xl bg-sub p-3 text-sm">
        <b>
          {side === "BUYER" ? "You reported" : `${c.buyer} reported`}: {c.reason}
        </b>
        {c.details ? <p className="mt-1 whitespace-pre-wrap text-muted">{c.details}</p> : null}
        {c.photos.length ? (
          <div className="mt-2 flex flex-wrap gap-2">
            {c.photos.map((u) => (
              <a key={u} href={u} target="_blank" rel="noreferrer">
                {/* biome-ignore lint/performance/noImgElement: case photo */}
                <img
                  src={u}
                  alt="Sent by the buyer"
                  className="size-20 rounded-lg border border-line object-cover"
                />
              </a>
            ))}
          </div>
        ) : null}
      </div>

      {c.offer && (c.stage === "OFFERED" || c.stage === "DECLINED") ? (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm">
          <b>{side === "BUYER" ? "The seller offered" : "Your offer"}</b>
          <p className="mt-1">{c.offerText}</p>
          {!c.online && c.offer.kind !== "REPLACEMENT" ? (
            <p className="mt-1 text-[13px] text-muted">
              The order was paid by direct transfer, so the seller sends this refund from their bank.
            </p>
          ) : null}
          {side === "BUYER" && c.stage === "OFFERED" ? (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                className={cn(btn.primary, "w-full")}
                disabled={pending}
                onClick={() => go(() => buyerDecides(c.orderId, k, true))}
              >
                Accept
              </button>
              <button
                type="button"
                className={cn(btn.ghost, "w-full")}
                disabled={pending}
                onClick={() => go(() => buyerDecides(c.orderId, k, false))}
              >
                Decline
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {c.outcome ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm">
          <b>{c.outcome}</b>
          {refundNote ? <p className="mt-1">{refundNote}</p> : null}
        </div>
      ) : null}

      {c.stage === "ESCALATED" ? (
        <p className="rounded-xl bg-violet-50 p-3 text-sm text-violet-950">
          A KobaCart reviewer is looking at messages and evidence from both sides. You can still add messages
          below.
        </p>
      ) : null}

      <div>
        <h2 className="mb-2 font-extrabold">Messages</h2>
        {c.messages.length ? (
          <ol className="grid gap-2">
            {c.messages.map((m) => (
              <li
                key={m.at + m.body}
                className={cn(
                  "rounded-xl p-3 text-sm",
                  m.from === "KOBACART"
                    ? "bg-violet-50"
                    : (side === "BUYER" ? m.from === "BUYER" : m.from === "SELLER")
                      ? "ml-6 bg-emerald-50"
                      : "mr-6 bg-sub",
                )}
              >
                <span className="text-xs font-bold text-muted">
                  {WHO[m.from as keyof typeof WHO]} · {when(m.at)}
                </span>
                <p className="mt-0.5 whitespace-pre-wrap">{m.body}</p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted">No messages yet.</p>
        )}
        {talk ? (
          <div className="mt-3 grid gap-2">
            <label htmlFor="cmsg" className="sr-only">
              Message
            </label>
            <textarea
              id="cmsg"
              rows={2}
              value={msg}
              maxLength={1000}
              onChange={(e) => setMsg(e.target.value)}
              className="w-full rounded-xl border border-line p-3 text-[15px]"
              placeholder={side === "BUYER" ? "Write to the seller" : "Write to the buyer"}
            />
            <button
              type="button"
              className={cn(btn.ghost, "justify-self-start")}
              disabled={pending || !msg.trim()}
              onClick={() =>
                go(
                  () => (side === "BUYER" ? buyerMessage(c.orderId, k, msg) : sellerMessage(c.orderId, msg)),
                  () => setMsg(""),
                )
              }
            >
              Send message
            </button>
          </div>
        ) : null}
      </div>

      {side === "SELLER" && ["OPEN", "DECLINED", "OFFERED"].includes(c.stage) ? (
        <button type="button" className={cn(btn.primary, "w-full")} onClick={() => setSheet("offer")}>
          {c.stage === "OFFERED" ? "Change your offer" : "Offer a fix"}
        </button>
      ) : null}
      {canStep ? (
        <button type="button" className={cn(btn.ghost, "w-full")} onClick={() => setSheet("step")}>
          Ask KobaCart to step in
        </button>
      ) : null}
      {err && !sheet ? (
        <p className="text-sm font-semibold text-red-700" role="alert">
          {err}
        </p>
      ) : null}

      {sheet ? (
        <div
          className="fixed inset-0 z-50 grid items-end sm:place-items-center"
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            aria-label="Close"
            className="absolute inset-0 bg-slate-950/50"
            onClick={() => setSheet(null)}
          />
          <div className="relative max-h-[92dvh] w-full overflow-auto rounded-t-[20px] bg-surface p-5 pb-[calc(20px+env(safe-area-inset-bottom))] sm:max-w-md sm:rounded-[20px]">
            {sheet === "offer" ? (
              <>
                <h2 className="text-xl font-extrabold">Offer a fix</h2>
                <p className="mt-1 mb-3 text-sm text-muted">The buyer accepts or declines it.</p>
                <div className="grid gap-2">
                  {(
                    [
                      ["FULL", `Full refund (${c.totalText})`],
                      ["PARTIAL", "Partial refund"],
                      ["REPLACEMENT", "Send a replacement"],
                    ] as const
                  ).map(([v, l]) => (
                    <label
                      key={v}
                      className={cn(
                        "flex items-center gap-2 rounded-xl border p-3 text-sm font-semibold",
                        kind === v ? "border-navy bg-navy-select" : "border-line",
                      )}
                    >
                      <input type="radio" name="kind" checked={kind === v} onChange={() => setKind(v)} />
                      {l}
                    </label>
                  ))}
                </div>
                {kind === "PARTIAL" ? (
                  <label className="mt-3 block text-sm font-bold">
                    Amount to refund
                    <input
                      inputMode="decimal"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
                      className="mt-1 w-full rounded-xl border border-line p-3 text-[15px] font-normal"
                      placeholder="e.g. 5000"
                    />
                  </label>
                ) : null}
                {kind === "REPLACEMENT" ? (
                  <div className="mt-3 grid gap-2">
                    {(
                      [
                        ["address", "Delivery address"],
                        ["courier", "Courier or rider"],
                        ["eta", "Expected delivery, e.g. Fri 14 Dec"],
                      ] as const
                    ).map(([f, l]) => (
                      <label key={f} className="block text-sm font-bold">
                        {l}
                        <input
                          value={rep[f]}
                          onChange={(e) => setRep({ ...rep, [f]: e.target.value })}
                          className="mt-1 w-full rounded-xl border border-line p-3 text-[15px] font-normal"
                        />
                      </label>
                    ))}
                  </div>
                ) : null}
                {kind !== "REPLACEMENT" && !c.online ? (
                  <p className="mt-3 rounded-lg bg-amber-50 p-2 text-[13px] text-amber-900">
                    This order was paid to you by direct transfer, so you send the refund from your bank if
                    the buyer accepts.
                  </p>
                ) : null}
                {err ? <p className="mt-2 text-sm font-semibold text-red-700">{err}</p> : null}
                <button
                  type="button"
                  className={cn(btn.primary, "mt-4 w-full")}
                  disabled={pending}
                  onClick={() =>
                    go(() =>
                      makeOffer(
                        c.orderId,
                        kind === "FULL"
                          ? { kind }
                          : kind === "PARTIAL"
                            ? { kind, amount: Number(amount) }
                            : { kind, ...rep },
                      ),
                    )
                  }
                >
                  {pending ? "Sending…" : "Send offer"}
                </button>
              </>
            ) : (
              <>
                <h2 className="text-xl font-extrabold">Ask KobaCart to step in</h2>
                <p className="mt-1 mb-3 text-sm text-muted">
                  A reviewer reads the messages and evidence from both sides, then decides.
                </p>
                <label className="block text-sm font-bold">
                  What happened?
                  <textarea
                    rows={3}
                    value={note}
                    maxLength={900}
                    onChange={(e) => setNote(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-line p-3 text-[15px] font-normal"
                  />
                </label>
                {side === "SELLER" ? (
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <label className="block text-sm font-bold">
                      Rider or courier <span className="font-normal text-muted">optional</span>
                      <input
                        value={rider.rider}
                        onChange={(e) => setRider({ ...rider, rider: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-line p-3 text-[15px] font-normal"
                      />
                    </label>
                    <label className="block text-sm font-bold">
                      Their phone <span className="font-normal text-muted">optional</span>
                      <input
                        inputMode="tel"
                        value={rider.phone}
                        onChange={(e) => setRider({ ...rider, phone: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-line p-3 text-[15px] font-normal"
                      />
                    </label>
                  </div>
                ) : null}
                <b className="mt-3 block text-sm">
                  Evidence <span className="font-normal text-muted">photos or screenshots, up to 5</span>
                </b>
                <div className="mt-1">
                  <PhotoPicker
                    value={files}
                    onChange={setFiles}
                    max={5}
                    getTicket={() =>
                      side === "BUYER" ? buyerPhotoUpload(c.orderId, k) : sellerPhotoUpload(c.orderId)
                    }
                  />
                </div>
                {err ? <p className="mt-2 text-sm font-semibold text-red-700">{err}</p> : null}
                <button
                  type="button"
                  className={cn(btn.primary, "mt-4 w-full")}
                  disabled={pending}
                  onClick={() =>
                    go(() =>
                      side === "BUYER"
                        ? buyerStepIn(c.orderId, k, note, files)
                        : sellerStepIn(c.orderId, { note, files, ...rider }),
                    )
                  }
                >
                  {pending ? "Sending…" : "Send to KobaCart"}
                </button>
              </>
            )}
            <button type="button" className={cn(btn.ghost, "mt-2 w-full")} onClick={() => setSheet(null)}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
