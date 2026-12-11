"use client";

import {
  autoMap,
  buildProducts,
  type ColumnMap,
  type CountryCode,
  checkProduct,
  detectFormat,
  FORMATS,
  finalProduct,
  findTwins,
  formatMoney,
  IMPORT_FIELDS,
  IMPORT_LIMITS,
  type ImportProduct,
  type ImportSource,
  type Issue,
  isHttpUrl,
  normHeader,
  parseCsv,
  TEMPLATE_ROWS,
  toCsv,
  toMinor,
} from "@sabicart/core";
import { cn } from "@sabicart/ui";
import { useState } from "react";
import { btn } from "@/components/ui";
import { beginImport, copyPhotos, endImport, sendBatch, undo } from "./actions";

type Existing = { id: string; name: string; sku: string | null; price: number; stock: number };
type Room = {
  planName: string;
  plan: string;
  count: number;
  cap: number;
  room: number;
  canBuySlots: boolean;
  slotPrice: number;
  growthMonthly: number;
  proMonthly: number;
};
type Left = { n: string; why: string; f?: boolean };
type Hist = {
  id: string;
  source: string;
  fileName: string;
  status: string;
  added: number;
  updated: number;
  skipped: number;
  failed: number;
  hidden: number;
  photosTotal: number;
  photosDone: number;
  photosFailed: number;
  notImported: Left[];
  createdAt: string;
  undoneAt: string | null;
};
type Item = ImportProduct & {
  i: number;
  skip: boolean;
  issues: Issue[];
  dup: Existing | null;
  act: "skip" | "update" | "new";
  pick: boolean;
};
type Want = ImportSource;
type Step = "home" | "upload" | "map" | "fix" | "dup" | "limit" | "run" | "done";

const HOW: Partial<Record<ImportSource, string>> = {
  SHOPIFY:
    "In Shopify admin, go to Products → Export, choose All products and “CSV for Excel, Numbers or other spreadsheet programs”. Shopify emails the file if you have more than 50 products.",
  WOO: "In WordPress, go to Products → All Products → Export. Keep “Export all columns” and all product types, then click Generate CSV.",
};
const STEPS = ["Upload", "Match columns", "Preview and fix", "Import"];
const pill = {
  ok: "bg-emerald/12 text-emerald-800",
  warn: "bg-amber-100 text-amber-900",
  bad: "bg-red-100 text-red-800",
  info: "bg-blue-100 text-blue-800",
  gray: "bg-slate-100 text-slate-600",
};

function Bar({ n }: { n: number }) {
  return (
    <ol className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold" aria-label="Import steps">
      {STEPS.map((s, i) => (
        <li
          key={s}
          className={cn("flex items-center gap-2", i > n && "text-muted")}
          aria-current={i === n ? "step" : undefined}
        >
          <i
            className={cn(
              "grid size-6 place-items-center rounded-full border text-xs not-italic",
              i < n
                ? "border-emerald bg-emerald text-white"
                : i === n
                  ? "border-emerald text-emerald"
                  : "border-line",
            )}
          >
            {i < n ? "✓" : i + 1}
          </i>
          {s}
        </li>
      ))}
    </ol>
  );
}
function Foot({ children, note }: { children: React.ReactNode; note?: React.ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-20 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur lg:bottom-0 lg:left-[256px]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-end gap-2">
        {note ? <span className="mr-auto basis-full text-sm text-muted sm:basis-auto">{note}</span> : null}
        {children}
      </div>
    </div>
  );
}
const Err = ({ err }: { err: string }) =>
  err ? (
    <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800" role="alert">
      {err}
    </p>
  ) : null;
function Thumb({ src, n }: { src?: string; n: number }) {
  return (
    <span className="relative block size-10 flex-none rounded-lg border border-dashed border-line bg-slate-50">
      {src && isHttpUrl(src) ? (
        // biome-ignore lint/performance/noImgElement: preview of a link from the seller's file
        <img
          src={src}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 size-full rounded-lg object-cover"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
      ) : null}
      {n > 1 ? (
        <em className="absolute -bottom-1.5 -right-1.5 rounded-full bg-ink px-1.5 text-[10.5px] font-bold not-italic text-white">
          {Math.min(n, IMPORT_LIMITS.photos)}
        </em>
      ) : null}
    </span>
  );
}

function download(name: string, rows: (string | number)[][]) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function ImportCentre(props: {
  country: CountryCode;
  currency: string;
  photosReady: boolean;
  existing: Existing[];
  room: Room;
  history: Hist[];
}) {
  const { country, currency, room } = props;
  const money = (major: number) => formatMoney(toMinor(major, country), country);
  const [step, setStep] = useState<Step>("home");
  const [want, setWant] = useState<Want>("SHEET");
  const [file, setFile] = useState<{ name: string; head: string[]; rows: string[][] } | null>(null);
  const [source, setSource] = useState<ImportSource>("SHEET");
  const [det, setDet] = useState<ImportSource>("SHEET");
  const [map, setMap] = useState<ColumnMap | null>(null);
  const [auto, setAuto] = useState<ColumnMap | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [show, setShow] = useState(true);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<Record<number, boolean>>({});
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState(props.history);
  const [run, setRun] = useState({
    sent: 0,
    total: 0,
    photos: 0,
    photosTotal: 0,
    phase: "products" as "products" | "photos" | "done",
  });
  const [report, setReport] = useState<{
    jobId: string;
    added: number;
    updated: number;
    left: Left[];
    hidden: number;
    photosFailed: number;
    photosLeft: number;
    undone: boolean;
  } | null>(null);
  const [allLeft, setAllLeft] = useState(false);

  const go = (s: Step) => {
    setErr("");
    setStep(s);
    window.scrollTo({ top: 0 });
  };

  /* ---------- reading the file ---------- */
  function load(name: string, text: string) {
    const rows = parseCsv(text);
    if (rows.length < 2) return setErr("That file has no product rows.");
    if (rows.length - 1 > IMPORT_LIMITS.rows)
      return setErr(
        `Up to ${IMPORT_LIMITS.rows.toLocaleString()} rows per file. Split it into smaller files.`,
      );
    const head = (rows[0] as string[]).map((h) => h.trim());
    const d = detectFormat(head);
    setFile({ name, head, rows: rows.slice(1) });
    setDet(d);
    pickSource(d, head);
    go("map");
  }
  function pickSource(s: ImportSource, head = file?.head ?? []) {
    const m = autoMap(head, s);
    setSource(s);
    setMap(m);
    setAuto({ ...m });
  }
  function onFile(f: File | undefined) {
    if (!f) return;
    setErr("");
    if (!/\.csv$/i.test(f.name))
      return setErr(
        "Upload a CSV file. In Excel use File → Save As → CSV; in Google Sheets use File → Download → Comma-separated values (.csv).",
      );
    if (f.size > IMPORT_LIMITS.bytes) return setErr("That file is over 10 MB. Split it into smaller files.");
    const r = new FileReader();
    r.onload = () => load(f.name, String(r.result ?? ""));
    r.onerror = () => setErr("We couldn't read that file. Try again.");
    r.readAsText(f);
  }

  /* ---------- building and checking products ---------- */
  const match = (p: ImportProduct): Existing | null => {
    const sku = p.sku.trim().toLowerCase();
    return (
      (sku && props.existing.find((e) => e.sku && e.sku.toLowerCase() === sku)) ||
      props.existing.find((e) => normHeader(e.name) === normHeader(p.name)) ||
      null
    );
  };
  function check(list: Item[]): Item[] {
    const twins = findTwins(list);
    const sourceName = FORMATS[source].short === "spreadsheet" ? "your file" : FORMATS[source].short;
    return list.map((it) => {
      const issues = checkProduct(it, { twins, sourceName });
      return { ...it, issues, skip: it.fail ? true : it.skip, dup: it.fail ? null : match(it) };
    });
  }
  function build() {
    if (!file || !map) return;
    const list = buildProducts(file.head, file.rows, source, map).map(
      (p, i): Item => ({ ...p, i, skip: false, issues: [], dup: null, act: "skip", pick: false }),
    );
    const checked = check(list).map((x) => ({ ...x, act: x.dup ? ("skip" as const) : ("new" as const) }));
    setItems(checked);
    setAll(false);
    setOpen({});
    go("fix");
  }
  const edit = (i: number, patch: Partial<ImportProduct>) =>
    setItems((L) =>
      check(L.map((x) => (x.i === i ? { ...x, ...patch, varyPrice: patch.price ? false : x.varyPrice } : x))),
    );
  const isErr = (x: Item) => !x.skip && x.issues.some((y) => y.level === "error");
  const live = items.filter((x) => !x.skip && !isErr(x));
  const adds = live.filter((x) => !x.dup || x.act === "new");
  const updates = live.filter((x) => x.dup && x.act === "update");

  function toLimit() {
    const picked = adds.map((x, j) => ({ ...x, pick: j < room.room }));
    setItems((L) => L.map((x) => picked.find((p) => p.i === x.i) ?? { ...x, pick: false }));
    if (adds.length > room.room) go("limit");
    else start(new Set(adds.map((x) => x.i)));
  }

  /* ---------- running the import ---------- */
  async function start(picked: Set<number>) {
    if (!file) return;
    setBusy(true);
    const left: Left[] = [];
    const send: Item[] = [];
    for (const x of items) {
      if (x.fail) left.push({ n: x.name || "(no name)", why: x.fail, f: true });
      else if (x.skip) left.push({ n: x.name || "(no name)", why: "You skipped it" });
      else if (isErr(x))
        left.push({
          n: x.name || "(no name)",
          why: x.issues.find((y) => y.level === "error")?.text ?? "Not valid",
          f: true,
        });
      else if (x.dup && x.act === "skip")
        left.push({ n: x.name, why: "Already in your store (you chose skip)" });
      else if (x.dup && x.act === "update") send.push(x);
      else if (picked.has(x.i)) send.push(x);
      else left.push({ n: x.name, why: "No room on your plan" });
    }
    const b = await beginImport({
      source,
      fileName: file.name,
      rows: file.rows.length,
      products: items.length,
    });
    if (!b.ok) {
      setBusy(false);
      return setErr(b.error);
    }
    const jobId = b.jobId;
    setRun({ sent: 0, total: send.length, photos: 0, photosTotal: 0, phase: "products" });
    go("run");
    const SIZE = 25;
    const chunks = Math.max(1, Math.ceil(send.length / SIZE), Math.ceil(left.length / 500));
    let added = 0;
    let updated = 0;
    for (let c = 0; c < chunks; c++) {
      const part = send.slice(c * SIZE, c * SIZE + SIZE);
      const r = await sendBatch(
        jobId,
        {
          items: part.map((x) => {
            const f = finalProduct(x);
            return {
              action: x.dup && x.act === "update" ? ("update" as const) : ("new" as const),
              matchId: x.dup && x.act === "update" ? x.dup.id : undefined,
              hidden: Boolean(x.hidden),
              product: { ...f, images: props.photosReady ? f.images : [] },
            };
          }),
          left: left.slice(c * 500, c * 500 + 500),
        },
        show,
      );
      if (!r.ok) {
        setBusy(false);
        await endImport(jobId);
        setErr(`${r.error} Products already sent were imported: you can undo them from Past imports.`);
        return go("fix");
      }
      added += r.added;
      updated += r.updated;
      setRun((s) => ({ ...s, sent: Math.min(s.total, (c + 1) * SIZE) }));
    }
    await endImport(jobId);
    // Photos: copy into our storage a batch at a time.
    let ph = { total: 0, done: 0, failed: 0, left: 0 };
    setRun((s) => ({ ...s, phase: "photos" }));
    for (let n = 0; n < 200; n++) {
      const r = await copyPhotos(jobId);
      if (!r.ok) break;
      ph = r;
      setRun((s) => ({ ...s, photos: r.done + r.failed, photosTotal: r.total }));
      if (!r.left) break;
    }
    const hidden = send.filter((x) => !x.dup && (!show || x.hidden)).length;
    const serverLeft = send.length - added - updated;
    setReport({
      jobId,
      added,
      updated,
      left: [
        ...left,
        ...(serverLeft > 0
          ? [
              {
                n: `${serverLeft} product${serverLeft === 1 ? "" : "s"}`,
                why: "No room on your plan when we saved them",
              },
            ]
          : []),
      ],
      hidden,
      photosFailed: ph.failed,
      photosLeft: ph.left,
      undone: false,
    });
    setHistory((h) => [
      {
        id: jobId,
        source,
        fileName: file.name,
        status: added + updated ? (left.length ? "PARTIAL" : "DONE") : "FAILED",
        added,
        updated,
        skipped: left.filter((x) => !x.f).length,
        failed: left.filter((x) => x.f).length,
        hidden,
        photosTotal: ph.total,
        photosDone: ph.done,
        photosFailed: ph.failed,
        notImported: left,
        createdAt: new Date().toISOString(),
        undoneAt: null,
      },
      ...h,
    ]);
    setRun((s) => ({ ...s, phase: "done" }));
    setBusy(false);
    setAllLeft(false);
    go("done");
  }

  async function doUndo(jobId: string, a: number, u: number) {
    if (
      !window.confirm(
        `Undo this import?\n\nRemoves the ${a} product${a === 1 ? "" : "s"} it added and puts back the ${u} it changed. Products that already have orders are archived instead of deleted. Orders aren't affected.`,
      )
    )
      return;
    setBusy(true);
    const r = await undo(jobId);
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    setHistory((h) =>
      h.map((x) => (x.id === jobId ? { ...x, status: "UNDONE", undoneAt: new Date().toISOString() } : x)),
    );
    setReport((x) => (x && x.jobId === jobId ? { ...x, undone: true } : x));
  }

  async function resumePhotos(jobId: string) {
    setBusy(true);
    for (let n = 0; n < 200; n++) {
      const r = await copyPhotos(jobId);
      if (!r.ok) {
        setErr(r.error);
        break;
      }
      setHistory((h) =>
        h.map((x) =>
          x.id === jobId ? { ...x, photosDone: r.done, photosFailed: r.failed, photosTotal: r.total } : x,
        ),
      );
      if (!r.left) break;
    }
    setBusy(false);
  }

  /* ---------- screens ---------- */
  if (step === "home") {
    const pending = history.filter(
      (h) => h.status !== "UNDONE" && h.photosTotal > h.photosDone + h.photosFailed,
    );
    const card = (s: ImportSource, title: string, body: string, rec = false) => (
      <button
        type="button"
        key={s}
        onClick={() => {
          setWant(s);
          go("upload");
        }}
        className="relative grid content-start gap-1.5 rounded-card border-[1.5px] border-emerald/70 bg-surface p-4 text-left transition hover:shadow-[0_10px_24px_rgba(15,23,42,.07)]"
      >
        {rec ? (
          <em
            className={cn(
              "absolute right-3 top-3 rounded-full px-2 py-0.5 text-[11.5px] font-extrabold not-italic",
              pill.ok,
            )}
          >
            Recommended
          </em>
        ) : null}
        <b className="pr-24">{title}</b>
        <small className="text-[13px] leading-snug text-muted">{body}</small>
      </button>
    );
    const soon = (title: string, body: string) => (
      <div
        key={title}
        className="relative grid content-start gap-1.5 rounded-card border border-line bg-surface p-4 opacity-90"
      >
        <em
          className={cn(
            "absolute right-3 top-3 rounded-full px-2 py-0.5 text-[11.5px] font-extrabold not-italic",
            pill.gray,
          )}
        >
          Soon
        </em>
        <b className="pr-16">{title}</b>
        <small className="text-[13px] leading-snug text-muted">{body}</small>
        <a
          href="mailto:support@kobacart.com?subject=Sample%20export%20for%20imports"
          className="justify-self-start text-[13px] font-bold text-emerald-700 underline"
        >
          Send us a sample export
        </a>
      </div>
    );
    return (
      <div className="grid gap-4">
        <p className="text-muted">Bring your products in from a file instead of adding them one by one.</p>
        <Err err={err} />
        {pending.map((h) => (
          <div
            key={h.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-amber-300 bg-amber-50 p-4 text-sm"
          >
            <span>
              Photos are still being copied for <b>{h.fileName}</b> ({h.photosDone + h.photosFailed} of{" "}
              {h.photosTotal}).
            </span>
            <button
              type="button"
              className={cn(btn.ghost, "h-10")}
              disabled={busy}
              onClick={() => resumePhotos(h.id)}
            >
              {busy ? "Copying…" : "Finish copying photos"}
            </button>
          </div>
        ))}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {card(
            "SHEET",
            "Spreadsheet (CSV)",
            "Any product list saved as CSV from Excel, Google Sheets or another platform.",
            true,
          )}
          {card(
            "SHOPIFY",
            "Import Shopify CSV",
            "The product file you export from Shopify. Options and photos come in with each product.",
          )}
          {card(
            "WOO",
            "Import WooCommerce CSV",
            "The product file you export from WooCommerce. Simple and variable products, with their variations.",
          )}
          {soon(
            "Bumpa export",
            "We're checking real Bumpa export files first. Until then, export from Bumpa and upload it as a spreadsheet: you'll match the columns yourself.",
          )}
          {soon(
            "WhatsApp Business catalogue",
            "We're checking whether catalogues can be downloaded as a file. Until then, use a spreadsheet.",
          )}
        </div>
        <p className="text-sm text-muted">
          These read a file you export yourself. KobaCart doesn't connect to Shopify, WooCommerce or any other
          platform, and never asks for your password there.
        </p>
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-surface p-5">
          <div>
            <b>Start from our template</b>
            <p className="text-[13px] text-muted">The columns KobaCart reads, with two example rows.</p>
          </div>
          <button
            type="button"
            className={btn.ghost}
            onClick={() => download("kobacart-products-template.csv", TEMPLATE_ROWS)}
          >
            Download CSV template
          </button>
        </section>
        <section className="rounded-card border border-line bg-surface p-5">
          <h2 className="mb-3 text-lg font-extrabold">Past imports</h2>
          {history.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="py-2 pr-3">File</th>
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Result</th>
                    <th className="py-2" />
                  </tr>
                </thead>
                <tbody>
                  {history.map((h) => (
                    <tr key={h.id} className="border-t border-line align-top">
                      <td className="py-2.5 pr-3">
                        <b className="block max-w-[240px] truncate">{h.fileName}</b>
                        <small className="text-muted">
                          {FORMATS[h.source as ImportSource]?.label ?? h.source}
                        </small>
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        {new Date(h.createdAt).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="py-2.5 pr-3">
                        {h.added} added{h.updated ? ` · ${h.updated} updated` : ""}
                        {h.skipped ? ` · ${h.skipped} skipped` : ""}
                        {h.failed ? ` · ${h.failed} failed` : ""}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-xs font-bold",
                            h.status === "UNDONE"
                              ? pill.gray
                              : h.status === "DONE"
                                ? pill.ok
                                : h.status === "FAILED"
                                  ? pill.bad
                                  : pill.warn,
                          )}
                        >
                          {h.status === "UNDONE"
                            ? "Undone"
                            : h.status === "DONE"
                              ? "Completed"
                              : h.status === "FAILED"
                                ? "Nothing imported"
                                : h.status === "RUNNING"
                                  ? "Didn't finish"
                                  : "Some not imported"}
                        </span>
                        {h.status !== "UNDONE" && h.added + h.updated > 0 ? (
                          <button
                            type="button"
                            disabled={busy}
                            className="ml-3 text-xs font-bold text-red-700 underline"
                            onClick={() => doUndo(h.id, h.added, h.updated)}
                          >
                            Undo
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-muted">No imports yet.</p>
          )}
        </section>
      </div>
    );
  }

  if (step === "upload")
    return (
      <div className="grid gap-4">
        <Bar n={0} />
        <h2 className="text-xl font-extrabold">Upload your file</h2>
        <Err err={err} />
        <label
          className="grid cursor-pointer place-items-center gap-1 rounded-card border-2 border-dashed border-line bg-surface px-4 py-12 text-center transition hover:border-emerald"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            onFile(e.dataTransfer.files[0]);
          }}
        >
          <input
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => onFile(e.target.files?.[0])}
          />
          <b>Drop your CSV file here</b>
          <span className="text-sm">
            or <u>choose a file</u>
          </span>
          <small className="text-muted">
            .csv · up to 10 MB · up to {IMPORT_LIMITS.rows.toLocaleString()} rows
          </small>
        </label>
        <p className="rounded-xl bg-blue-50 p-3 text-sm text-blue-900">
          Your {room.planName} plan has room for <b>{room.room}</b> more product{room.room === 1 ? "" : "s"} (
          {room.cap} in total). If your file has more, you'll choose which to bring in.
        </p>
        <section className="rounded-card border border-line bg-surface p-5">
          <h3 className="mb-1 font-extrabold">
            {HOW[want] ? `Exporting from ${FORMATS[want].short}` : "Exporting from another platform"}
          </h3>
          <p className="text-sm text-muted">
            {HOW[want] ??
              "Most platforms let you download your products as a CSV file from their products page. Upload that file here and match its columns on the next step."}{" "}
            {HOW[want]
              ? `Upload that file here without changing it. We read the file only: nothing connects to your ${FORMATS[want].short} store.`
              : "We don't need your password or any access to the other platform."}
          </p>
        </section>
        <Foot>
          <button type="button" className={btn.ghost} onClick={() => go("home")}>
            Cancel
          </button>
        </Foot>
      </div>
    );

  if (step === "map" && file && map) {
    const F = FORMATS[source];
    const required = IMPORT_FIELDS.filter((f) => f[2]).every(([k]) => map[k] >= 0);
    const matched = IMPORT_FIELDS.filter(([k]) => map[k] >= 0 || map[k] === -2).length;
    const used = new Set(Object.values(map).filter((j) => j >= 0));
    for (const n of F.also) {
      const j = file.head.findIndex((h) => normHeader(h) === normHeader(n));
      if (j >= 0) used.add(j);
    }
    const unused = file.head.filter((h, i) => !used.has(i) && h.trim());
    const mis = want !== "SHEET" && det !== want;
    return (
      <div className="grid gap-4">
        <Bar n={1} />
        <div>
          <h2 className="text-xl font-extrabold">Match your columns</h2>
          <p className="text-muted">
            <b className="text-ink">{file.name}</b> · {file.rows.length} rows. We matched what we could. Check
            each one.
          </p>
        </div>
        {mis ? (
          <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            This doesn't look like {FORMATS[want].name}.{" "}
            {det === "SHEET"
              ? "We'll read it as a plain spreadsheet: match the columns below."
              : `It looks like ${FORMATS[det].name}, so we'll read it that way.`}
          </p>
        ) : null}
        {source !== "SHEET" ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border-[1.5px] border-blue-300 bg-blue-50 p-4">
            <div>
              <b className="block">Recognised: {F.name}</b>
              <small className="text-muted">
                {file.head.length} columns found. We filled in the matches: change any that are wrong.
              </small>
            </div>
            <button
              type="button"
              className="text-sm font-bold text-emerald-700 underline"
              onClick={() => pickSource("SHEET")}
            >
              Read as a plain spreadsheet instead
            </button>
          </div>
        ) : det !== "SHEET" ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border-[1.5px] border-blue-300 bg-blue-50 p-4">
            <div>
              <b className="block">This looks like {FORMATS[det].name}</b>
              <small className="text-muted">Reading it that way keeps options and photos together.</small>
            </div>
            <button
              type="button"
              className="text-sm font-bold text-emerald-700 underline"
              onClick={() => pickSource(det)}
            >
              Read it as {FORMATS[det].label}
            </button>
          </div>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-2">
          {IMPORT_FIELDS.map(([k, l0, req]) => {
            const j = map[k];
            const l = F.labels?.[k] ?? l0;
            if (j === -2)
              return (
                <div
                  key={k}
                  className="grid gap-1 rounded-card border-[1.5px] border-emerald/60 bg-surface p-4"
                >
                  <div className="flex items-center gap-2">
                    <b>Options</b>
                    <span className="text-xs font-bold text-emerald-700">✓ Automatic</span>
                  </div>
                  <small className="text-muted">
                    {source === "SHOPIFY"
                      ? "Read from the Option1–3 columns. Rows that share a Handle become one product with its options and photos."
                      : "Read from the Attribute 1–3 columns. Variation rows are joined to their parent product by ID or SKU."}
                  </small>
                </div>
              );
            return (
              <div
                key={k}
                className={cn(
                  "grid gap-2 rounded-card border-[1.5px] bg-surface p-4",
                  j >= 0 ? "border-emerald/60" : req ? "border-red-300" : "border-line",
                )}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <b>{l}</b>
                  {req ? (
                    <span className={cn("rounded px-1.5 text-[11px] font-bold", pill.bad)}>Required</span>
                  ) : null}
                  {j >= 0 && auto?.[k] === j ? (
                    <span className="text-xs font-bold text-emerald-700">✓ Matched</span>
                  ) : null}
                </div>
                <select
                  aria-label={`Column for ${l}`}
                  value={j}
                  onChange={(e) => setMap({ ...map, [k]: Number(e.target.value) } as ColumnMap)}
                  className="h-11 w-full rounded-button border-[1.5px] border-line bg-surface px-3 text-[15px]"
                >
                  <option value={-1}>{req ? "Choose a column" : "Don't import"}</option>
                  {file.head.map((h, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: rows from the file can repeat
                    <option key={`${h}-${i}`} value={i}>
                      {h || `Column ${i + 1}`}
                    </option>
                  ))}
                </select>
                {j >= 0 ? (
                  <small className="truncate text-muted">
                    e.g. {String(file.rows.find((r) => r[j])?.[j] ?? "").slice(0, 60)}
                  </small>
                ) : null}
              </div>
            );
          })}
        </div>
        <p className="text-sm text-muted">
          {source === "SHOPIFY"
            ? "Shopify's compare-at price becomes the old price shown crossed out, when it's higher than the price. "
            : ""}
          {source === "SHEET"
            ? "Options are read as a list separated by | or commas, e.g. S|M|L. Several photo links can share one cell. "
            : ""}
          Prices can include {currency} and commas.
        </p>
        {unused.length ? (
          <details className="text-sm text-muted">
            <summary className="cursor-pointer font-bold">
              {unused.length} column{unused.length === 1 ? "" : "s"} we don't use
            </summary>
            <p className="mt-1">{unused.join(", ")}</p>
          </details>
        ) : null}
        <Foot
          note={`${matched} of ${IMPORT_FIELDS.length} matched${required ? "" : " · name and price are needed"}`}
        >
          <button type="button" className={btn.ghost} onClick={() => go("upload")}>
            Back
          </button>
          <button type="button" className={btn.primary} disabled={!required} onClick={build}>
            Continue
          </button>
        </Foot>
      </div>
    );
  }

  if (step === "fix") {
    const fails = items.filter((x) => x.fail).length;
    const errs = items.filter(isErr).length;
    const warns = items.filter(
      (x) => !x.skip && !isErr(x) && x.issues.some((y) => y.level === "warn"),
    ).length;
    const dups = items.filter((x) => !x.skip && x.dup).length;
    const skipped = items.filter((x) => x.skip && !x.fail).length;
    const opts = items.reduce((a, x) => a + x.variants.length, 0);
    const list = all ? items : items.slice(0, 30);
    return (
      <div className="grid gap-4">
        <Bar n={2} />
        <div>
          <h2 className="text-xl font-extrabold">Preview and fix</h2>
          <p className="text-muted">
            {items.length} products from {file?.rows.length ?? 0} rows
            {opts ? `, with ${opts} option combinations` : ""}.
          </p>
        </div>
        <Err err={err} />
        <div className="flex flex-wrap gap-2 text-sm font-bold">
          {fails ? (
            <span className={cn("rounded-full px-3 py-1", pill.bad)}>{fails} can't be imported</span>
          ) : null}
          {errs ? <span className={cn("rounded-full px-3 py-1", pill.bad)}>{errs} to fix</span> : null}
          {warns ? (
            <span className={cn("rounded-full px-3 py-1", pill.warn)}>{warns} with a warning</span>
          ) : null}
          {dups ? (
            <span className={cn("rounded-full px-3 py-1", pill.info)}>
              {dups} look like products you already have
            </span>
          ) : null}
          <span className={cn("rounded-full px-3 py-1", pill.ok)}>{live.length} ready</span>
        </div>
        <div className="overflow-x-auto rounded-card border border-line bg-surface">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-3 py-2.5">Skip</th>
                <th className="px-3 py-2.5">Product</th>
                <th className="px-3 py-2.5">Price</th>
                <th className="px-3 py-2.5">Stock</th>
                <th className="px-3 py-2.5">Category</th>
                <th className="px-3 py-2.5">Check</th>
              </tr>
            </thead>
            <tbody>
              {list.map((x) => {
                const f = finalProduct(x);
                const needPrice = !x.skip && (!x.price || x.varyPrice);
                return [
                  <tr key={x.i} className={cn("border-t border-line align-top", x.skip && "opacity-55")}>
                    <td className="px-3 py-3">
                      <input
                        type="checkbox"
                        checked={x.skip}
                        disabled={Boolean(x.fail)}
                        aria-label={`Skip ${x.name || "row"}`}
                        onChange={(e) =>
                          setItems((L) => L.map((y) => (y.i === x.i ? { ...y, skip: e.target.checked } : y)))
                        }
                      />
                    </td>
                    <td className="px-3 py-3">
                      <span className="flex gap-2.5">
                        <Thumb src={x.images[0]} n={x.images.length} />
                        <span className="grid min-w-0 gap-0.5">
                          {!x.name.trim() && !x.skip ? (
                            <input
                              className="h-9 w-48 rounded-lg border-[1.5px] border-red-300 px-2"
                              placeholder="Add a name"
                              onBlur={(e) =>
                                e.target.value.trim() && edit(x.i, { name: e.target.value.trim() })
                              }
                            />
                          ) : (
                            <b className="max-w-[260px] truncate">{x.name || "(no name)"}</b>
                          )}
                          {f.options.length ? (
                            <small className="text-muted">
                              {f.options.map((o) => `${o.name}: ${o.values.join(", ")}`).join(" · ")}
                            </small>
                          ) : null}
                          {x.variants.length ? (
                            <button
                              type="button"
                              className="justify-self-start text-left text-[12.5px] font-bold text-emerald-700 underline"
                              aria-expanded={Boolean(open[x.i])}
                              onClick={() => setOpen((o) => ({ ...o, [x.i]: !o[x.i] }))}
                            >
                              {x.variants.length} combinations in your file {open[x.i] ? "▴" : "▾"}
                            </button>
                          ) : null}
                        </span>
                      </span>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      {x.fail ? (
                        "–"
                      ) : needPrice ? (
                        <input
                          inputMode="decimal"
                          defaultValue={x.price || ""}
                          placeholder={`${currency} price`}
                          aria-label={`Price for ${x.name}`}
                          className={cn(
                            "h-9 w-32 rounded-lg border-[1.5px] px-2",
                            x.price ? "border-amber-300" : "border-red-300",
                          )}
                          onBlur={(e) => {
                            const v = Number(e.target.value.replace(/[^\d.]/g, ""));
                            if (v > 0) edit(x.i, { price: v, sale: 0 });
                          }}
                        />
                      ) : (
                        <>
                          {money(f.price)}
                          {f.compareAt ? (
                            <small className="block text-muted line-through">{money(f.compareAt)}</small>
                          ) : null}
                        </>
                      )}
                    </td>
                    <td className="px-3 py-3">{x.fail ? "–" : f.stock}</td>
                    <td className="px-3 py-3">{f.category || "–"}</td>
                    <td className="px-3 py-3">
                      <span className="flex flex-wrap gap-1">
                        {x.fail ? (
                          <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", pill.bad)}>
                            Can't import: {x.fail}
                          </span>
                        ) : x.skip ? (
                          <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", pill.gray)}>
                            Skipped
                          </span>
                        ) : x.issues.length ? (
                          x.issues.map((y) => (
                            <span
                              key={y.text}
                              className={cn(
                                "rounded-full px-2 py-0.5 text-xs font-bold",
                                y.level === "error" ? pill.bad : pill.warn,
                              )}
                            >
                              {y.text}
                            </span>
                          ))
                        ) : x.dup ? (
                          <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", pill.info)}>
                            Possible duplicate
                          </span>
                        ) : (
                          <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", pill.ok)}>
                            Ready
                          </span>
                        )}
                      </span>
                    </td>
                  </tr>,
                  x.variants.length && open[x.i] ? (
                    <tr key={`${x.i}-v`} className="bg-slate-50">
                      <td />
                      <td colSpan={5} className="px-3 pb-3">
                        <p className="py-2 text-[13px] text-muted">
                          KobaCart keeps the options so buyers can choose, with one price and one stock count
                          for the product. Per-option prices, stock and SKUs aren't imported.
                        </p>
                        <table className="w-full text-[13px]">
                          <thead className="text-xs text-muted">
                            <tr>
                              <th className="py-1 text-left">Combination</th>
                              <th className="py-1 text-left">Price in file</th>
                              <th className="py-1 text-left">Stock</th>
                              <th className="py-1 text-left">SKU</th>
                            </tr>
                          </thead>
                          <tbody>
                            {x.variants
                              .map((v, j) => ({ v, id: `${x.i}.${j}` }))
                              .map(({ v, id }) => (
                                <tr key={id} className="border-t border-line">
                                  <td className="py-1.5">{Object.values(v.o).join(" / ") || "—"}</td>
                                  <td className="py-1.5">{v.price ? money(v.sale || v.price) : "–"}</td>
                                  <td className="py-1.5">{v.stock}</td>
                                  <td className="py-1.5">{v.sku || "–"}</td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  ) : null,
                ];
              })}
            </tbody>
          </table>
        </div>
        {items.length > 30 && !all ? (
          <button
            type="button"
            className="justify-self-center text-sm font-bold text-emerald-700 underline"
            onClick={() => setAll(true)}
          >
            Show all {items.length} products
          </button>
        ) : null}
        <section className="grid gap-2 rounded-card border border-line bg-surface p-5">
          <h3 className="font-extrabold">After import</h3>
          {[
            [true, "Show them on my store straight away"],
            [false, "Keep them hidden so I can check them first"],
          ].map(([v, l]) => (
            <label key={String(v)} className="flex items-center gap-2">
              <input type="radio" name="vis" checked={show === v} onChange={() => setShow(v as boolean)} />{" "}
              {l}
            </label>
          ))}
          <small className="text-muted">
            Products that were drafts or unpublished in your file stay hidden either way. Updates to existing
            products keep their current setting.
          </small>
          {!props.photosReady ? (
            <small className="font-semibold text-amber-800">
              Photo copying isn't switched on yet, so products import without photos.
            </small>
          ) : null}
        </section>
        <Foot
          note={
            <>
              {live.length} ready · {skipped} skipped{fails ? ` · ${fails} can't be imported` : ""}
              {errs ? <b className="text-red-700"> · {errs} to fix or skip</b> : null}
            </>
          }
        >
          <button type="button" className={btn.ghost} onClick={() => go("map")}>
            Back
          </button>
          <button
            type="button"
            className={btn.primary}
            disabled={Boolean(errs) || !live.length}
            onClick={() => (dups ? go("dup") : toLimit())}
          >
            Continue
          </button>
        </Foot>
      </div>
    );
  }

  if (step === "dup") {
    const D = items.filter((x) => !x.skip && !isErr(x) && x.dup);
    return (
      <div className="grid gap-4">
        <Bar n={2} />
        <div>
          <h2 className="text-xl font-extrabold">Products you may already have</h2>
          <p className="text-muted">
            {D.length} product{D.length === 1 ? "" : "s"} match one in your store by name or SKU. Choose what
            to do with each. Nothing in your store changes unless you choose to update it.
          </p>
        </div>
        {D.map((x) => {
          const e = x.dup as Existing;
          const f = finalProduct(x);
          return (
            <section key={x.i} className="grid gap-3 rounded-card border border-line bg-surface p-4">
              <small className="text-muted">
                Match by {x.sku && e.sku && x.sku.toLowerCase() === e.sku.toLowerCase() ? "SKU" : "name"}
              </small>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-3">
                  <small className="text-muted">In your file</small>
                  <b className="block">{x.name}</b>
                  <span className="text-sm">
                    {money(f.price)} · {f.stock} in stock
                    {f.options.length
                      ? ` · ${f.options.length} option${f.options.length === 1 ? "" : "s"}`
                      : ""}
                  </span>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <small className="text-muted">In your store now</small>
                  <b className="block">{e.name}</b>
                  <span className="text-sm">
                    {formatMoney(e.price, country)} · {e.stock} in stock
                  </span>
                </div>
              </div>
              {/* biome-ignore lint/a11y/useSemanticElements: a row of choice buttons */}
              <div className="flex flex-wrap gap-2" role="group" aria-label={`What to do with ${x.name}`}>
                {(
                  [
                    ["skip", "Skip"],
                    ["update", "Update the existing one"],
                    ["new", "Add as new"],
                  ] as const
                ).map(([k, l]) => (
                  <button
                    type="button"
                    key={k}
                    aria-pressed={x.act === k}
                    onClick={() => setItems((L) => L.map((y) => (y.i === x.i ? { ...y, act: k } : y)))}
                    className="rounded-full border-[1.5px] border-line px-3.5 py-1.5 text-sm font-semibold aria-pressed:border-navy aria-pressed:bg-navy aria-pressed:text-white"
                  >
                    {l}
                  </button>
                ))}
              </div>
              {x.act === "update" ? (
                <small className="text-muted">
                  Replaces its price, stock and description{f.options.length ? ", options" : ""}
                  {f.images.length ? " and photos" : ""} with the ones in your file. Past orders and reviews
                  stay.
                </small>
              ) : null}
            </section>
          );
        })}
        <Foot>
          <button type="button" className={btn.ghost} onClick={() => go("fix")}>
            Back
          </button>
          <button type="button" className={btn.primary} onClick={toLimit}>
            Continue
          </button>
        </Foot>
      </div>
    );
  }

  if (step === "limit") {
    const L = items.filter((x) => adds.some((a) => a.i === x.i));
    const sel = L.filter((x) => x.pick).length;
    const next =
      room.plan === "STARTER"
        ? ["Growth", room.growthMonthly, 50]
        : room.plan === "GROWTH"
          ? ["Pro", room.proMonthly, 100]
          : null;
    return (
      <div className="grid gap-4">
        <Bar n={2} />
        <div>
          <h2 className="text-xl font-extrabold">More products than your plan allows</h2>
          <p className="text-muted">
            You're adding <b className="text-ink">{L.length}</b> new products. Your {room.planName} plan has
            room for <b className="text-ink">{room.room}</b> more ({room.cap} in total). Updates to existing
            products don't count.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {room.canBuySlots ? (
            <section className="grid gap-1 rounded-card border border-line bg-surface p-4">
              <b>+20 products</b>
              <span>{formatMoney(room.slotPrice, "NG")} once for this store</span>
              <a className={cn(btn.ghost, "mt-2 h-10 justify-self-start")} href="/dashboard/billing">
                Add +20 products
              </a>
            </section>
          ) : null}
          {next ? (
            <section className="grid gap-1 rounded-card border border-line bg-surface p-4">
              <b>Upgrade to {next[0]}</b>
              <span>{formatMoney(next[1] as number, "NG")} a month</span>
              <small className="text-muted">{next[2]} products in total.</small>
              <a className={cn(btn.ghost, "mt-2 h-10 justify-self-start")} href="/dashboard/billing">
                See plans
              </a>
            </section>
          ) : null}
        </div>
        <p className="text-sm text-muted">
          After adding room, come back and import the file again: products you already brought in will show as
          duplicates you can skip.
        </p>
        <section className="rounded-card border border-line bg-surface p-4">
          <div className="mb-2 flex justify-between">
            <b>Choose which to bring in now</b>
            <span className="text-sm text-muted">
              {sel} of {room.room} chosen
            </span>
          </div>
          <div className="max-h-[420px] overflow-y-auto">
            {L.map((x) => (
              <label key={x.i} className="flex items-center gap-3 border-t border-line py-2 text-sm">
                <input
                  type="checkbox"
                  checked={x.pick}
                  disabled={!x.pick && sel >= room.room}
                  onChange={(e) =>
                    setItems((I) => I.map((y) => (y.i === x.i ? { ...y, pick: e.target.checked } : y)))
                  }
                />
                <b className="flex-1 truncate">{x.name}</b>
                <span>{money(finalProduct(x).price)}</span>
              </label>
            ))}
          </div>
          <small className="text-muted">
            The rest are listed in the report, so you can import them later.
          </small>
        </section>
        <Foot>
          <button
            type="button"
            className={btn.ghost}
            onClick={() => go(items.some((x) => !x.skip && x.dup) ? "dup" : "fix")}
          >
            Back
          </button>
          <button
            type="button"
            className={btn.primary}
            disabled={busy || (!sel && !updates.length)}
            onClick={() => start(new Set(L.filter((x) => x.pick).map((x) => x.i)))}
          >
            Import {sel + updates.length} product{sel + updates.length === 1 ? "" : "s"}
          </button>
        </Foot>
      </div>
    );
  }

  if (step === "run") {
    const pct =
      run.phase === "products"
        ? Math.round((run.sent / Math.max(1, run.total)) * 60)
        : 60 + Math.round((run.photos / Math.max(1, run.photosTotal || 1)) * 40);
    return (
      <div className="grid gap-4">
        <Bar n={3} />
        <section className="grid justify-items-center gap-3 rounded-card border border-line bg-surface p-8 text-center">
          <h2 className="text-xl font-extrabold">Importing your products</h2>
          <p className="text-muted">{file?.name}</p>
          <div
            className="h-3 w-full max-w-md overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="h-full bg-emerald transition-all" style={{ width: `${pct}%` }} />
          </div>
          <ul className="grid gap-1 text-sm">
            <li>
              {run.phase === "products"
                ? `Saving products (${run.sent} of ${run.total})`
                : `✓ Saved ${run.total} products`}
            </li>
            {run.phase !== "products" ? (
              <li>
                {run.photosTotal
                  ? `Copying photos to your store (${run.photos} of ${run.photosTotal})`
                  : "Checking photos"}
              </li>
            ) : null}
          </ul>
          <p className="rounded-xl bg-blue-50 p-3 text-sm text-blue-900">
            Keep this page open until it finishes. If you leave while photos are copying, you can finish them
            from Import products.
          </p>
        </section>
      </div>
    );
  }

  if (step === "done" && report) {
    const skipped = report.left.filter((x) => !x.f);
    const failed = report.left.filter((x) => x.f);
    const rowsOf = (n: string) => items.filter((x) => x.name === n).flatMap((x) => x.rows);
    return (
      <div className="grid gap-4">
        <div>
          <h2 className="text-xl font-extrabold">Import finished</h2>
          <p className="text-muted">{file?.name}</p>
        </div>
        <Err err={err} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(
            [
              ["Added", report.added, "ok"],
              ["Updated", report.updated, "ok"],
              ["Skipped", skipped.length, skipped.length ? "warn" : "ok"],
              ["Failed", failed.length, failed.length ? "bad" : "ok"],
            ] as const
          ).map(([l, n, c]) => (
            <div key={l} className="rounded-card border border-line bg-surface p-4">
              <small className="block font-bold text-muted">{l}</small>
              <b className={cn("text-3xl", c === "bad" && "text-red-700", c === "warn" && "text-amber-700")}>
                {n}
              </b>
            </div>
          ))}
        </div>
        {report.undone ? (
          <p className="rounded-xl bg-slate-100 p-3 text-sm font-semibold">This import was undone.</p>
        ) : null}
        {report.hidden ? (
          <p className="rounded-xl bg-blue-50 p-3 text-sm text-blue-900">
            {report.hidden} product{report.hidden === 1 ? " is" : "s are"} hidden because{" "}
            {show ? "they were drafts or unpublished in your file" : "you chose to check them first"}. Turn
            them on from Products when you're ready.
          </p>
        ) : null}
        {report.photosFailed ? (
          <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            {report.photosFailed} photo{report.photosFailed === 1 ? "" : "s"} couldn't be copied from{" "}
            {report.photosFailed === 1 ? "its link" : "their links"}. Those products are imported without
            them: add photos from each product's page.
          </p>
        ) : null}
        {report.photosLeft ? (
          <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            Some photos are still waiting to be copied. Finish them from Import products.
          </p>
        ) : null}
        {report.left.length ? (
          <section className="rounded-card border border-line bg-surface p-5">
            <h3 className="mb-2 font-extrabold">Not imported</h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="py-2 pr-3">Product</th>
                    <th className="py-2 pr-3">Result</th>
                    <th className="py-2">Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {(allLeft ? report.left : report.left.slice(0, 10)).map((x, j) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: rows from the file can repeat
                    <tr key={`${x.n}-${j}`} className="border-t border-line">
                      <td className="py-2 pr-3 font-semibold">{x.n}</td>
                      <td className="py-2 pr-3">
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-xs font-bold",
                            x.f ? pill.bad : pill.gray,
                          )}
                        >
                          {x.f ? "Failed" : "Skipped"}
                        </span>
                      </td>
                      <td className="py-2">{x.why}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {report.left.length > 10 && !allLeft ? (
              <button
                type="button"
                className="mt-2 text-sm font-bold text-emerald-700 underline"
                onClick={() => setAllLeft(true)}
              >
                Show all {report.left.length}
              </button>
            ) : null}
            <p className="mt-3 text-sm text-muted">
              Download these rows, fix them or make room on your plan, then import the file again.
            </p>
            <button
              type="button"
              className={cn(btn.ghost, "mt-2 h-10")}
              onClick={() =>
                file &&
                download("not-imported.csv", [
                  file.head,
                  ...[...new Set(report.left.flatMap((x) => rowsOf(x.n)))].map(
                    (j) => file.rows[j] as string[],
                  ),
                ])
              }
            >
              Download these rows (CSV)
            </button>
          </section>
        ) : null}
        <Foot>
          <button
            type="button"
            className="mr-auto text-sm font-bold text-red-700 underline disabled:text-muted disabled:no-underline"
            disabled={busy || report.undone || report.added + report.updated === 0}
            onClick={() => doUndo(report.jobId, report.added, report.updated)}
          >
            {report.undone ? "Import undone" : "Undo this import"}
          </button>
          <button type="button" className={btn.ghost} onClick={() => go("home")}>
            New import
          </button>
          <a className={btn.primary} href="/dashboard/products">
            View products
          </a>
        </Foot>
      </div>
    );
  }
  return null;
}
