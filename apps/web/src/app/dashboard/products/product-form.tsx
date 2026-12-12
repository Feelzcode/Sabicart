"use client";

import { cn } from "@sabicart/ui";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Button, btn, Field, Input, Select } from "@/components/ui";
import { shrinkImage } from "@/lib/shrink-image";
import { deleteProduct, getUploadTicket, type ProductInput, saveProduct } from "./actions";

type Img = ProductInput["images"][number] & { preview?: string; uploading?: boolean; uid: string };
type Opt = { uid: string; name: string; values: string[]; adds: Record<string, string> };
type Extra = { uid: string; name: string; price: string };
type Question = {
  uid: string;
  label: string;
  type: "text" | "long" | "date";
  required: boolean;
  hint: string;
};
const num = (s: string) => Number(s.replace(/[^\d.]/g, "")) || 0;

const OPTION_TYPES: Record<string, string[]> = {
  Size: ["XS", "S", "M", "L", "XL", "XXL"],
  Colour: ["Black", "White", "Red", "Blue", "Green", "Brown"],
  Shade: ["Fair", "Light", "Medium", "Tan", "Deep"],
  Length: ['12"', '16"', '20"', '24"'],
  Storage: ["64GB", "128GB", "256GB"],
  Portion: ["Small", "Regular", "Large"],
  Scent: ["Unscented", "Vanilla", "Coconut"],
  Material: ["Gold", "Silver", "Leather"],
};
let n = 0;
const uid = () => `u${++n}`;

export function ProductForm({
  currency,
  categories,
  initial,
}: {
  currency: string;
  categories: string[];
  initial?: Omit<ProductInput, "options" | "images" | "extras" | "questions"> & {
    options: { name: string; values: string[]; adds?: number[] }[];
    images: ProductInput["images"];
    extras?: { name: string; price: number }[];
    questions?: Omit<Question, "uid">[];
  };
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  const [name, setName] = useState(initial?.name ?? "");
  const [price, setPrice] = useState(initial ? String(initial.price) : "");
  const [compareAt, setCompareAt] = useState(initial?.compareAt ? String(initial.compareAt) : "");
  const [stock, setStock] = useState(String(initial?.stock ?? 10));
  const [visible, setVisible] = useState(initial?.visible ?? true);
  const [cats, setCats] = useState(categories);
  const [category, setCategory] = useState(initial?.category ?? "");
  const [newCat, setNewCat] = useState("");
  const [summary, setSummary] = useState(initial?.summary ?? "");
  const [facts, setFacts] = useState<string[]>(initial?.facts.length ? initial.facts : ["", ""]);
  const [description, setDescription] = useState(initial?.description ?? "");
  const [opts, setOpts] = useState<Opt[]>(
    (initial?.options ?? []).map((o) => ({
      name: o.name,
      values: o.values,
      adds: Object.fromEntries(o.values.map((v, j) => [v, o.adds?.[j] ? String(o.adds[j]) : ""])),
      uid: uid(),
    })),
  );
  const [extras, setExtras] = useState<Extra[]>(
    (initial?.extras ?? []).map((x) => ({ uid: uid(), name: x.name, price: String(x.price) })),
  );
  const [questions, setQuestions] = useState<Question[]>(
    (initial?.questions ?? []).map((q) => ({ ...q, uid: uid() })),
  );
  const [imgs, setImgs] = useState<Img[]>((initial?.images ?? []).map((i) => ({ ...i, uid: uid() })));
  const fileRef = useRef<HTMLInputElement>(null);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setErr("");
    const t = await getUploadTicket();
    if (!t.ok) return setErr(t.error);
    for (const raw of [...files].slice(0, 8 - imgs.length)) {
      if (!raw.type.startsWith("image/")) continue;
      if (raw.size > 40 * 1024 * 1024) {
        setErr(`${raw.name} is too large. Try a photo under 40MB.`);
        continue;
      }
      const f = await shrinkImage(raw);
      if (f.size > 10 * 1024 * 1024) {
        setErr(`${raw.name} is over 10MB. Try a smaller photo.`);
        continue;
      }
      const id = uid();
      setImgs((x) => [
        ...x,
        {
          uid: id,
          url: "",
          key: "",
          width: null,
          height: null,
          preview: URL.createObjectURL(f),
          uploading: true,
        },
      ]);
      const fd = new FormData();
      for (const [k, v] of Object.entries(t.ticket.fields)) fd.append(k, v);
      fd.append("file", f);
      try {
        const r = await fetch(t.ticket.url, { method: "POST", body: fd });
        const j = (await r.json()) as {
          secure_url?: string;
          public_id?: string;
          width?: number;
          height?: number;
          error?: { message: string };
        };
        if (!r.ok || !j.secure_url) throw new Error(j.error?.message ?? "Upload failed");
        setImgs((x) =>
          x.map((i) =>
            i.uid === id
              ? {
                  ...i,
                  url: j.secure_url ?? "",
                  key: j.public_id ?? "",
                  width: j.width ?? null,
                  height: j.height ?? null,
                  uploading: false,
                }
              : i,
          ),
        );
      } catch (e) {
        setImgs((x) => x.filter((i) => i.uid !== id));
        setErr(`Couldn't upload ${raw.name}: ${(e as Error).message}`);
      }
    }
  }

  function submit() {
    setErr("");
    if (imgs.some((i) => i.uploading)) return setErr("Wait for the photos to finish uploading");
    const cat = category === "__new" ? newCat.trim() : category;
    start(async () => {
      const r = await saveProduct({
        id: initial?.id,
        name,
        price: Number(price.replace(/[^\d.]/g, "")) || 0,
        compareAt: compareAt ? Number(compareAt.replace(/[^\d.]/g, "")) || null : null,
        stock: Math.max(0, Math.floor(Number(stock) || 0)),
        visible,
        category: cat || null,
        summary,
        facts: facts.map((f) => f.trim()).filter(Boolean),
        description,
        options: opts
          .filter((o) => o.name.trim() && o.values.length)
          .map(({ name, values, adds }) => ({ name, values, adds: values.map((v) => num(adds[v] ?? "")) })),
        extras: extras
          .filter((x) => x.name.trim() || x.price)
          .map((x) => ({ name: x.name.trim(), price: num(x.price) })),
        questions: questions
          .filter((q) => q.label.trim())
          .map(({ label, type, required, hint }) => ({
            label: label.trim(),
            type,
            required,
            hint: hint.trim(),
          })),
        images: imgs.map(({ url, key, width, height }) => ({ url, key, width, height })),
      });
      if (r.ok) router.push("/dashboard/products");
      else setErr(r.error);
    });
  }

  const sec = "grid gap-4 rounded-card border border-line bg-surface p-4 sm:p-5";
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start">
      <div className="grid gap-4">
        <section className={sec}>
          <h2 className="text-lg font-bold">Photos</h2>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {imgs.map((im, i) => (
              <div key={im.uid} className="group relative aspect-square overflow-hidden rounded-xl bg-sub">
                {/* biome-ignore lint/performance/noImgElement: upload preview */}
                <img
                  src={im.preview ?? im.url}
                  alt=""
                  className={cn("size-full object-cover", im.uploading && "opacity-50")}
                />
                {im.uploading ? (
                  <span className="absolute inset-0 grid place-items-center text-xs font-bold">
                    Uploading…
                  </span>
                ) : null}
                {i === 0 && !im.uploading ? (
                  <span className="absolute left-1.5 top-1.5 rounded-full bg-navy px-2 py-0.5 text-[10.5px] font-bold text-white">
                    Main
                  </span>
                ) : null}
                <div className="absolute inset-x-1.5 bottom-1.5 flex justify-between opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                  {i > 0 ? (
                    <button
                      type="button"
                      className="rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-bold"
                      onClick={() => setImgs((x) => [x[i] as Img, ...x.filter((_, k) => k !== i)])}
                    >
                      Make main
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    aria-label="Remove photo"
                    className="grid size-6 place-items-center rounded-full bg-white/90 text-xs font-bold"
                    onClick={() => setImgs((x) => x.filter((_, k) => k !== i))}
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
            {imgs.length < 8 ? (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="grid aspect-square place-items-center rounded-xl border-2 border-dashed border-line text-center text-sm font-semibold text-muted transition hover:border-emerald hover:text-ink"
              >
                <span>
                  <span className="block text-2xl">+</span>Add photo
                </span>
              </button>
            ) : null}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => upload(e.target.files).finally(() => (e.target.value = ""))}
          />
          <p className="text-[13px] text-muted">
            Up to 8 photos. The first one shows on your store and in link previews.
          </p>
        </section>

        <section className={sec}>
          <h2 className="text-lg font-bold">Details</h2>
          <Field label="Name" htmlFor="pn">
            <Input
              id="pn"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Amaka Wrap Midi Dress"
            />
          </Field>
          <Field label="Category" htmlFor="pc" hint="Buyers can filter your store by category.">
            <Select id="pc" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">No category</option>
              {cats.map((c) => (
                <option key={c}>{c}</option>
              ))}
              <option value="__new">+ New category…</option>
            </Select>
          </Field>
          {category === "__new" ? (
            <div className="flex gap-2">
              <Input
                autoFocus
                value={newCat}
                onChange={(e) => setNewCat(e.target.value)}
                placeholder="e.g. Dresses"
                aria-label="New category name"
              />
              <Button
                type="button"
                variant="ghost"
                disabled={!newCat.trim()}
                onClick={() => {
                  const v = newCat.trim();
                  if (!cats.includes(v)) setCats([...cats, v]);
                  setCategory(v);
                  setNewCat("");
                }}
              >
                Add
              </Button>
            </div>
          ) : null}
          <Field
            label={
              <span className="flex justify-between">
                Short summary <span className="font-medium text-muted">{summary.length}/140</span>
              </span>
            }
            htmlFor="ps"
            hint="One or two lines buyers see first, in the quick view."
          >
            <textarea
              id="ps"
              rows={2}
              maxLength={140}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="e.g. A wrap midi in Ankara cotton with a tie waist."
              className="w-full rounded-button border-[1.5px] border-line bg-surface px-3.5 py-2.5 text-[15px] outline-none focus:border-emerald"
            />
          </Field>
          <Field label="Key facts" hint="Up to 4 short points, e.g. 100% cotton, True to size.">
            <div className="grid gap-2 sm:grid-cols-2">
              {facts.map((f, i) => (
                <Input
                  // biome-ignore lint/suspicious/noArrayIndexKey: fixed small list edited in place
                  key={i}
                  value={f}
                  maxLength={40}
                  onChange={(e) => setFacts(facts.map((x, k) => (k === i ? e.target.value : x)))}
                  placeholder={
                    ["e.g. 100% cotton", "e.g. True to size", "e.g. Hand wash cold", "e.g. Made in Lagos"][i]
                  }
                  aria-label={`Key fact ${i + 1}`}
                />
              ))}
            </div>
            {facts.length < 4 ? (
              <button
                type="button"
                className="justify-self-start text-sm font-bold text-emerald-deep"
                onClick={() => setFacts([...facts, ""])}
              >
                + Add a fact
              </button>
            ) : null}
          </Field>
          <Field
            label="Full description"
            htmlFor="pd"
            hint="Shows on the full product page. Delivery and returns come from your store settings."
          >
            <textarea
              id="pd"
              rows={6}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Fabric, fit, sizing, how to care for it, what's in the box…"
              className="w-full rounded-button border-[1.5px] border-line bg-surface px-3.5 py-2.5 text-[15px] outline-none focus:border-emerald"
            />
          </Field>
        </section>

        <section className={sec}>
          <div>
            <h2 className="text-lg font-bold">Options buyers choose</h2>
            <p className="text-[13px] text-muted">
              Sizes for clothes, shades for make-up, length for wigs, storage for phones, portion for food.
            </p>
          </div>
          {opts.map((o, i) => (
            <div key={o.uid} className="grid gap-2 rounded-xl border border-line p-3">
              <div className="flex gap-2">
                <Select
                  value={o.name}
                  aria-label="Option type"
                  onChange={(e) =>
                    setOpts(
                      opts.map((x, k) =>
                        k === i ? { ...x, name: e.target.value, values: [], adds: {} } : x,
                      ),
                    )
                  }
                >
                  {[...new Set([o.name, ...Object.keys(OPTION_TYPES)])].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </Select>
                <button
                  type="button"
                  aria-label="Remove option"
                  className="grid size-12 flex-none place-items-center rounded-full text-muted hover:bg-sub"
                  onClick={() => setOpts(opts.filter((_, k) => k !== i))}
                >
                  ✕
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[...new Set([...(OPTION_TYPES[o.name] ?? []), ...o.values])].map((v) => {
                  const on = o.values.includes(v);
                  return (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={on}
                      onClick={() =>
                        setOpts(
                          opts.map((x, k) =>
                            k === i
                              ? { ...x, values: on ? x.values.filter((y) => y !== v) : [...x.values, v] }
                              : x,
                          ),
                        )
                      }
                      className="rounded-full border border-line px-3 py-1.5 text-sm font-semibold transition aria-pressed:border-navy aria-pressed:bg-navy-select"
                    >
                      {v}
                    </button>
                  );
                })}
              </div>
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const inp = e.currentTarget.elements.namedItem("v") as HTMLInputElement;
                  const v = inp.value.trim();
                  if (v && !o.values.includes(v))
                    setOpts(opts.map((x, k) => (k === i ? { ...x, values: [...x.values, v] } : x)));
                  inp.value = "";
                }}
              >
                <Input
                  name="v"
                  placeholder={`Add your own ${o.name.toLowerCase()}`}
                  aria-label="Add your own value"
                />
                <button type="submit" className={btn.ghost}>
                  Add
                </button>
              </form>
              {o.values.length ? (
                <details
                  className="rounded-lg bg-sub/60 px-3 py-2"
                  open={o.values.some((v) => num(o.adds[v] ?? "") > 0)}
                >
                  <summary className="cursor-pointer text-sm font-bold">
                    Extra cost for some choices (optional)
                  </summary>
                  <p className="mt-1 text-[13px] text-muted">
                    Leave empty when a choice costs the same. Buyers see “XL +{currency}2,000” and pay the new
                    total.
                  </p>
                  <div className="mt-2 grid gap-1.5">
                    {o.values.map((v) => (
                      <div key={v} className="flex items-center gap-2 text-sm">
                        <span className="flex-1 font-semibold">{v}</span>
                        <span className="flex-none whitespace-nowrap text-muted">+{currency}</span>
                        <Input
                          inputMode="decimal"
                          className="h-10 w-28! flex-none"
                          placeholder="0"
                          aria-label={`Extra cost for ${v}`}
                          value={o.adds[v] ?? ""}
                          onChange={(e) =>
                            setOpts(
                              opts.map((x, k) =>
                                k === i
                                  ? { ...x, adds: { ...x.adds, [v]: e.target.value.replace(/[^\d.]/g, "") } }
                                  : x,
                              ),
                            )
                          }
                        />
                      </div>
                    ))}
                  </div>
                </details>
              ) : null}
            </div>
          ))}
          {opts.length < 3 ? (
            <button
              type="button"
              className={cn(btn.ghost, "justify-self-start")}
              onClick={() =>
                setOpts([
                  ...opts,
                  {
                    uid: uid(),
                    name: Object.keys(OPTION_TYPES).find((t) => !opts.some((o) => o.name === t)) ?? "Size",
                    values: [],
                    adds: {},
                  },
                ])
              }
            >
              + Add {opts.length ? "another option" : "an option"}
            </button>
          ) : null}
        </section>

        <section className={sec}>
          <div>
            <h2 className="text-lg font-bold">Extras (optional)</h2>
            <p className="text-[13px] text-muted">
              Paid add-ons buyers can tick, e.g. Gift wrap, Express tailoring, Extra topping. Up to 6.
            </p>
          </div>
          {extras.map((x, i) => (
            <div key={x.uid} className="flex flex-wrap items-center gap-2">
              <Input
                className="w-auto! min-w-0 flex-[1_1_180px]"
                maxLength={60}
                placeholder="e.g. Gift wrap and a note"
                aria-label={`Extra ${i + 1} name`}
                value={x.name}
                onChange={(e) =>
                  setExtras(extras.map((y, k) => (k === i ? { ...y, name: e.target.value } : y)))
                }
              />
              <span className="flex flex-none items-center gap-1">
                <span className="whitespace-nowrap font-semibold text-muted">+{currency}</span>
                <Input
                  inputMode="decimal"
                  className="w-28! flex-none"
                  placeholder="1500"
                  aria-label={`Extra ${i + 1} price`}
                  value={x.price}
                  onChange={(e) =>
                    setExtras(
                      extras.map((y, k) =>
                        k === i ? { ...y, price: e.target.value.replace(/[^\d.]/g, "") } : y,
                      ),
                    )
                  }
                />
              </span>
              <button
                type="button"
                aria-label={`Remove extra ${i + 1}`}
                className="grid size-10 flex-none place-items-center rounded-full text-muted hover:bg-sub"
                onClick={() => setExtras(extras.filter((_, k) => k !== i))}
              >
                ✕
              </button>
            </div>
          ))}
          {extras.length < 6 ? (
            <button
              type="button"
              className={cn(btn.ghost, "justify-self-start")}
              onClick={() => setExtras([...extras, { uid: uid(), name: "", price: "" }])}
            >
              + Add an extra
            </button>
          ) : null}
        </section>

        <section className={sec}>
          <div>
            <h2 className="text-lg font-bold">Questions for the buyer (optional)</h2>
            <p className="text-[13px] text-muted">
              Things you need to know before you make or send this item, e.g. Date you need it, Name to
              engrave, Message on the cake. Answered at checkout and shown on the order. Up to 4.
            </p>
          </div>
          {questions.map((q, i) => (
            <div key={q.uid} className="grid gap-2 rounded-xl border border-line p-3">
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  className="w-auto! min-w-0 flex-[1_1_180px]"
                  maxLength={60}
                  placeholder="e.g. Date you need it"
                  aria-label={`Question ${i + 1}`}
                  value={q.label}
                  onChange={(e) =>
                    setQuestions(questions.map((y, k) => (k === i ? { ...y, label: e.target.value } : y)))
                  }
                />
                <Select
                  className="w-auto! flex-none"
                  aria-label={`Answer type for question ${i + 1}`}
                  value={q.type}
                  onChange={(e) =>
                    setQuestions(
                      questions.map((y, k) =>
                        k === i ? { ...y, type: e.target.value as Question["type"] } : y,
                      ),
                    )
                  }
                >
                  <option value="text">Short answer</option>
                  <option value="long">Long text</option>
                  <option value="date">Date</option>
                </Select>
                <label className="flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold">
                  <input
                    type="checkbox"
                    className="size-[18px] accent-emerald"
                    checked={q.required}
                    onChange={(e) =>
                      setQuestions(
                        questions.map((y, k) => (k === i ? { ...y, required: e.target.checked } : y)),
                      )
                    }
                  />
                  Required
                </label>
                <button
                  type="button"
                  aria-label={`Remove question ${i + 1}`}
                  className="grid size-10 flex-none place-items-center rounded-full text-muted hover:bg-sub"
                  onClick={() => setQuestions(questions.filter((_, k) => k !== i))}
                >
                  ✕
                </button>
              </div>
              <Input
                maxLength={80}
                className="text-sm"
                placeholder="Hint for the buyer (optional), e.g. Happy 30th Ada"
                aria-label={`Hint for question ${i + 1}`}
                value={q.hint}
                onChange={(e) =>
                  setQuestions(questions.map((y, k) => (k === i ? { ...y, hint: e.target.value } : y)))
                }
              />
            </div>
          ))}
          {questions.length < 4 ? (
            <button
              type="button"
              className={cn(btn.ghost, "justify-self-start")}
              onClick={() =>
                setQuestions([
                  ...questions,
                  { uid: uid(), label: "", type: "text", required: false, hint: "" },
                ])
              }
            >
              + Add a question
            </button>
          ) : null}
        </section>
      </div>

      <aside className="grid gap-4 lg:sticky lg:top-6">
        <section className={sec}>
          <h2 className="text-lg font-bold">Price &amp; stock</h2>
          <Field label="Price" htmlFor="pp">
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-semibold text-muted">
                {currency}
              </span>
              <Input
                id="pp"
                inputMode="decimal"
                value={price}
                onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))}
                className="pl-11"
                placeholder="35000"
              />
            </div>
          </Field>
          <Field
            label="Old price (optional)"
            htmlFor="pca"
            hint="Shows a Sale tag with this price crossed out."
          >
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-semibold text-muted">
                {currency}
              </span>
              <Input
                id="pca"
                inputMode="decimal"
                value={compareAt}
                onChange={(e) => setCompareAt(e.target.value.replace(/[^\d.]/g, ""))}
                className="pl-11"
              />
            </div>
          </Field>
          <Field label="Stock" htmlFor="pst">
            <Input
              id="pst"
              inputMode="numeric"
              value={stock}
              onChange={(e) => setStock(e.target.value.replace(/\D/g, ""))}
            />
          </Field>
          <button
            type="button"
            role="switch"
            aria-checked={visible}
            onClick={() => setVisible(!visible)}
            className="flex items-center gap-3 text-left"
          >
            <span
              className={cn(
                "relative h-7 w-12 flex-none rounded-full transition-colors",
                visible ? "bg-emerald" : "bg-slate-300",
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 size-6 rounded-full bg-white shadow transition-all",
                  visible ? "left-[22px]" : "left-0.5",
                )}
              />
            </span>
            <span>
              <b className="block text-[15px]">{visible ? "Showing on your store" : "Hidden from buyers"}</b>
              <small className="text-sm text-muted">You can change this any time.</small>
            </span>
          </button>
        </section>
        {err ? (
          <p className="rounded-button bg-red-50 p-3 text-sm font-semibold text-red-700">{err}</p>
        ) : null}
        <div className="grid gap-2">
          <Button type="button" onClick={submit} disabled={pending}>
            {pending ? "Saving…" : initial?.id ? "Save changes" : "Save product"}
          </Button>
          {initial?.id ? (
            <Button
              type="button"
              variant="ghost"
              className="text-red-700"
              disabled={pending}
              onClick={() => {
                if (!confirm("Remove this product from your store? Past orders keep their details.")) return;
                const id = initial.id;
                if (id)
                  start(async () => {
                    await deleteProduct(id);
                    router.push("/dashboard/products");
                  });
              }}
            >
              Remove product
            </Button>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
