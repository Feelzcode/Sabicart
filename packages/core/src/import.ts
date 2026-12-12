/**
 * Product import: read a CSV, recognise its format, and turn it into one product shape.
 * Framework-free, so the browser, the Next.js server and a future NestJS service share it.
 * Each source is an adapter; adding Bumpa later means adding one more adapter.
 * Prices are in major units (naira) here; the server converts to minor units.
 */

export type ImportSource = "SHEET" | "SHOPIFY" | "WOO";

/** KobaCart limits a product must fit (same as the product form). */
export const IMPORT_LIMITS = {
  rows: 5000,
  bytes: 10 * 1024 * 1024,
  name: 120,
  description: 5000,
  category: 60,
  photos: 8,
  options: 3,
  optionName: 30,
  values: 30,
  value: 40,
  maxPrice: 1_000_000_000,
} as const;

export type FieldKey =
  | "name"
  | "price"
  | "sale"
  | "description"
  | "category"
  | "stock"
  | "sku"
  | "images"
  | "options";
/** [key, label, required, header synonyms] */
export const IMPORT_FIELDS: [FieldKey, string, boolean, string[]][] = [
  [
    "name",
    "Product name",
    true,
    ["name", "product name", "product", "title", "product title", "item", "item name"],
  ],
  [
    "price",
    "Price",
    true,
    ["price", "amount", "selling price", "cost", "price ngn", "price n", "unit price", "regular price"],
  ],
  ["sale", "Sale price", false, ["sale price", "discount price", "promo price", "offer price"]],
  ["description", "Description", false, ["description", "details", "product description", "about"]],
  ["category", "Category", false, ["category", "collection", "type", "product type", "group", "categories"]],
  ["stock", "Stock", false, ["stock", "quantity", "qty", "inventory", "in stock", "stock quantity"]],
  ["sku", "SKU", false, ["sku", "code", "product code", "item code"]],
  [
    "images",
    "Photo links",
    false,
    [
      "image",
      "images",
      "image url",
      "image link",
      "image links",
      "photo",
      "photos",
      "photo url",
      "photo link",
      "photo links",
      "photo file",
      "photo files",
      "picture",
      "pictures",
    ],
  ],
  ["options", "Options", false, ["options", "variants", "sizes", "size", "colours", "colors"]],
];
/** Column index per field; -1 = not imported; -2 = read automatically by the format. */
export type ColumnMap = Record<FieldKey, number>;

export interface ImportVariant {
  o: Record<string, string>;
  price: number;
  sale: number;
  stock: number;
  sku: string;
}
export interface ImportOption {
  name: string;
  values: string[];
}
export interface ImportProduct {
  /** 0-based data-row indexes this product came from. */
  rows: number[];
  name: string;
  /** Regular price. */
  price: number;
  /** Sale price, 0 when none. Always lower than price. */
  sale: number;
  description: string;
  category: string;
  stock: number;
  sku: string;
  images: string[];
  options: ImportOption[];
  variants: ImportVariant[];
  /** Draft, archived or unpublished in the source: imports hidden. */
  hidden: false | "draft" | "archived" | "unpublished";
  /** Can't be imported at all (unsupported product type, orphan variation). */
  fail?: string;
  /** WooCommerce variable product. */
  variable?: boolean;
  /** Variants have different prices. */
  varyPrice?: boolean;
}

export const normHeader = (x: unknown) =>
  String(x ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** "₦45,000.50" → 45000.5; anything unreadable → 0. */
export function readMoney(x: unknown): number {
  const n = Number(String(x ?? "").replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

/** RFC 4180 CSV: quoted cells, doubled quotes, commas and line breaks inside quotes. Skips blank lines. */
export function parseCsv(text: string): string[][] {
  const t = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const out: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  const end = () => {
    row.push(cell);
    if (row.some((c) => c.trim())) out.push(row);
    row = [];
    cell = "";
  };
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) {
      if (ch === '"') {
        if (t[i + 1] === '"') {
          cell += '"';
          i++;
        } else q = false;
      } else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && t[i + 1] === "\n") i++;
      end();
    } else cell += ch;
  }
  if (cell || row.length) end();
  return out;
}

export function toCsv(rows: (string | number)[][]): string {
  return rows
    .map((r) =>
      r
        .map((c) => {
          const s = String(c ?? "");
          return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(","),
    )
    .join("\n");
}

const col = (head: string[], ...names: string[]) => {
  for (const n of names) {
    const j = head.findIndex((h) => normHeader(h) === normHeader(n));
    if (j >= 0) return j;
  }
  return -1;
};

export const htmlToText = (x: string) =>
  String(x || "")
    .replace(/<br\s*\/?>|<\/p>|<\/li>|<\/h\d>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;|&lsquo;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

/** Several photo links in one cell, split by |, commas or spaces before http. */
export const splitImages = (x: string) =>
  String(x || "")
    .split(/\s*[|,]\s*(?=\S)|\s+(?=https?:)/)
    .map((u) => u.trim())
    .filter(Boolean);

/** "Clothing > Dresses, Sale" → "Dresses" */
const lastCategory = (x: string) => (String(x || "").split(",")[0] ?? "").split(">").pop()?.trim() ?? "";

/** Shopify: price + compare-at price. */
const shopPrice = (price: number, compareAt: number) =>
  compareAt > price ? { price: compareAt, sale: price } : { price, sale: 0 };
/** WooCommerce: regular price + sale price. */
const wooPrice = (regular: number, sale: number) =>
  sale && regular && sale < regular ? { price: regular, sale } : { price: regular || sale, sale: 0 };

export interface FormatInfo {
  label: string;
  short: string;
  name: string;
  /** Columns read automatically besides the mapped ones (shown as "also read"). */
  also: string[];
  /** Mapped fields with a different meaning in this format. */
  labels?: Partial<Record<FieldKey, string>>;
}
export const FORMATS: Record<ImportSource, FormatInfo> = {
  SHEET: { label: "Spreadsheet", short: "spreadsheet", name: "a spreadsheet", also: [] },
  SHOPIFY: {
    label: "Shopify CSV",
    short: "Shopify",
    name: "a Shopify product export",
    also: [
      "Handle",
      "Option1 Name",
      "Option1 Value",
      "Option2 Name",
      "Option2 Value",
      "Option3 Name",
      "Option3 Value",
      "Variant Image",
      "Status",
      "Published",
    ],
    labels: { sale: "Compare-at price" },
  },
  WOO: {
    label: "WooCommerce CSV",
    short: "WooCommerce",
    name: "a WooCommerce product export",
    also: [
      "ID",
      "Type",
      "Parent",
      "Published",
      "Short description",
      "Attribute 1 name",
      "Attribute 1 value(s)",
      "Attribute 2 name",
      "Attribute 2 value(s)",
      "Attribute 3 name",
      "Attribute 3 value(s)",
    ],
  },
};

export function detectFormat(head: string[]): ImportSource {
  if (col(head, "Handle") >= 0 && col(head, "Variant Price") >= 0) return "SHOPIFY";
  if (
    col(head, "Regular price") >= 0 &&
    col(head, "Type") >= 0 &&
    (col(head, "Parent") >= 0 || col(head, "Attribute 1 name") >= 0)
  )
    return "WOO";
  return "SHEET";
}

export function autoMap(head: string[], source: ImportSource): ColumnMap {
  if (source === "SHOPIFY")
    return {
      name: col(head, "Title"),
      price: col(head, "Variant Price"),
      sale: col(head, "Variant Compare At Price"),
      description: col(head, "Body (HTML)"),
      category: col(head, "Type", "Product Category"),
      stock: col(head, "Variant Inventory Qty"),
      sku: col(head, "Variant SKU"),
      images: col(head, "Image Src"),
      options: -2,
    };
  if (source === "WOO")
    return {
      name: col(head, "Name"),
      price: col(head, "Regular price"),
      sale: col(head, "Sale price"),
      description: col(head, "Description", "Short description"),
      category: col(head, "Categories"),
      stock: col(head, "Stock"),
      sku: col(head, "SKU"),
      images: col(head, "Images"),
      options: -2,
    };
  const m = {} as ColumnMap;
  const used = new Set<number>();
  for (const [k, label, , syn] of IMPORT_FIELDS) {
    // Our own template uses the field labels as headers, so they always match.
    const j = head.findIndex(
      (h, i) => !used.has(i) && (syn.includes(normHeader(h)) || normHeader(h) === normHeader(label)),
    );
    m[k] = j;
    if (j >= 0) used.add(j);
  }
  return m;
}

/** Columns this source reads automatically or through the map. */
export function usedColumns(head: string[], source: ImportSource, map: ColumnMap): Set<number> {
  const s = new Set(Object.values(map).filter((j) => j >= 0));
  for (const n of FORMATS[source].also) {
    const j = col(head, n);
    if (j >= 0) s.add(j);
  }
  return s;
}

type Get = (r: string[], k: FieldKey) => string;
type Col = (r: string[], name: string) => string;

function blank(rows: number[]): ImportProduct {
  return {
    rows,
    name: "",
    price: 0,
    sale: 0,
    description: "",
    category: "",
    stock: 0,
    sku: "",
    images: [],
    options: [],
    variants: [],
    hidden: false,
  };
}

/** Variants decide the product's price and stock; a product with one plain variant has none. */
function finish(p: ImportProduct): ImportProduct {
  if (p.variants.length && p.options.length) {
    const prices = p.variants.map((v) => v.sale || v.price).filter(Boolean);
    const same = p.variants.every((v) => v.price === p.variants[0]?.price && v.sale === p.variants[0]?.sale);
    const first = p.variants.find((v) => v.price) ?? p.variants[0];
    if (same && first) {
      p.price = first.price;
      p.sale = first.sale;
    } else {
      // One price per product on KobaCart: start from the lowest, the seller checks it.
      const low = prices.length ? Math.min(...prices) : 0;
      p.price = low;
      p.sale = 0;
      p.varyPrice = true;
    }
    p.stock = p.variants.reduce((a, v) => a + v.stock, 0);
    if (!p.sku) p.sku = "";
  } else if (p.variants.length) {
    const v = p.variants[0] as ImportVariant;
    p.price = v.price;
    p.sale = v.sale;
    p.stock = v.stock;
    p.sku = p.sku || v.sku;
    p.variants = [];
  }
  return p;
}

function fromShopify(rows: string[][], g: Get, c: Col): ImportProduct[] {
  const by = new Map<string, ImportProduct & { k: number[] }>();
  const out: ImportProduct[] = [];
  rows.forEach((r, i) => {
    const h = c(r, "Handle");
    if (!h) {
      out.push(blank([i]));
      return;
    }
    let p = by.get(h);
    if (!p) {
      p = { ...blank([]), k: [] };
      by.set(h, p);
      out.push(p);
    }
    p.rows.push(i);
    if (!p.name && g(r, "name")) {
      p.name = g(r, "name");
      p.description = htmlToText(g(r, "description"));
      p.category = lastCategory(g(r, "category"));
      const st = c(r, "Status").toLowerCase();
      const pub = c(r, "Published").toLowerCase();
      if (st === "draft" || st === "archived") p.hidden = st;
      else if (pub === "false") p.hidden = "unpublished";
      for (let k = 1; k <= 3; k++) {
        const on = c(r, `Option${k} Name`);
        if (on && !(on === "Title" && c(r, `Option${k} Value`) === "Default Title")) {
          p.options.push({ name: on, values: [] });
          p.k.push(k);
        }
      }
    }
    for (const u of [g(r, "images"), c(r, "Variant Image")]) if (u && !p.images.includes(u)) p.images.push(u);
    if (g(r, "price") !== "" || c(r, "Option1 Value")) {
      const v: ImportVariant = {
        o: {},
        ...shopPrice(readMoney(g(r, "price")), readMoney(g(r, "sale"))),
        stock: Number.parseInt(g(r, "stock"), 10) || 0,
        sku: g(r, "sku"),
      };
      p.options.forEach((o, j) => {
        const val = c(r, `Option${p?.k[j]} Value`);
        if (val) {
          v.o[o.name] = val;
          if (!o.values.includes(val)) o.values.push(val);
        }
      });
      p.variants.push(v);
    }
  });
  return out.map((p) => {
    const { k: _k, ...rest } = p as ImportProduct & { k?: number[] };
    return finish(rest);
  });
}

function fromWoo(rows: string[][], g: Get, c: Col): ImportProduct[] {
  const out: ImportProduct[] = [];
  const byId = new Map<string, ImportProduct>();
  const bySku = new Map<string, ImportProduct>();
  const kids: [string[], number][] = [];
  rows.forEach((r, i) => {
    const t = c(r, "Type").toLowerCase();
    if (/variation/.test(t)) {
      kids.push([r, i]);
      return;
    }
    const pub = c(r, "Published");
    const p: ImportProduct = {
      ...blank([i]),
      name: g(r, "name"),
      description: htmlToText(g(r, "description") || c(r, "Short description")),
      category: lastCategory(g(r, "category")),
      sku: g(r, "sku"),
      images: splitImages(g(r, "images")),
      ...wooPrice(readMoney(g(r, "price")), readMoney(g(r, "sale"))),
      stock: Number.parseInt(g(r, "stock"), 10) || 0,
      hidden: pub !== "" && pub !== "1" ? "unpublished" : false,
      variable: /variable/.test(t),
    };
    if (t && !/simple|variable/.test(t)) {
      const kind = (t.split(",")[0] ?? t).trim();
      p.fail = `${kind.charAt(0).toUpperCase()}${kind.slice(1)} products can't be imported yet`;
    }
    if (p.variable)
      for (let k = 1; k <= 6; k++) {
        const on = c(r, `Attribute ${k} name`);
        const vs = c(r, `Attribute ${k} value(s)`);
        if (on && vs) p.options.push({ name: on, values: vs.split(/\s*,\s*/).filter(Boolean) });
      }
    const id = c(r, "ID");
    if (id) byId.set(id, p);
    if (p.sku) bySku.set(p.sku, p);
    out.push(p);
  });
  for (const [r, i] of kids) {
    const pr = c(r, "Parent");
    const p = /^id:/i.test(pr) ? byId.get(pr.slice(3)) : (bySku.get(pr) ?? byId.get(pr));
    if (!p) {
      out.push({
        ...blank([i]),
        name: g(r, "name"),
        sku: g(r, "sku"),
        fail: "Variation whose parent product isn't in this file",
      });
      continue;
    }
    p.rows.push(i);
    const v: ImportVariant = {
      o: {},
      ...wooPrice(readMoney(g(r, "price")), readMoney(g(r, "sale"))),
      stock: Number.parseInt(g(r, "stock"), 10) || 0,
      sku: g(r, "sku"),
    };
    for (let k = 1; k <= 6; k++) {
      const on = c(r, `Attribute ${k} name`);
      const val = c(r, `Attribute ${k} value(s)`);
      if (on && val) {
        v.o[on] = val;
        let o = p.options.find((x) => x.name === on);
        if (!o) {
          o = { name: on, values: [] };
          p.options.push(o);
        }
        if (!o.values.includes(val)) o.values.push(val);
      }
    }
    for (const u of splitImages(g(r, "images"))) if (!p.images.includes(u)) p.images.push(u);
    p.variants.push(v);
  }
  return out.map(finish);
}

function fromSheet(rows: string[][], g: Get, head: string[], map: ColumnMap): ImportProduct[] {
  const optName = map.options >= 0 ? (head[map.options] ?? "Options").trim() || "Options" : "Options";
  return rows.map((r, i) => {
    const vals = g(r, "options")
      ? g(r, "options")
          .split(/\s*[|,]\s*/)
          .filter(Boolean)
      : [];
    const pr = wooPrice(readMoney(g(r, "price")), readMoney(g(r, "sale")));
    return {
      ...blank([i]),
      name: g(r, "name"),
      ...pr,
      description: g(r, "description"),
      category: g(r, "category"),
      stock: Number.parseInt(g(r, "stock"), 10) || 0,
      sku: g(r, "sku"),
      images: splitImages(g(r, "images")),
      options: vals.length ? [{ name: optName, values: [...new Set(vals)] }] : [],
    };
  });
}

/** Turn file rows into products with the given source and column map. Empty rows are left out. */
export function buildProducts(
  head: string[],
  rows: string[][],
  source: ImportSource,
  map: ColumnMap,
): ImportProduct[] {
  const g: Get = (r, k) => (map[k] >= 0 ? String(r[map[k]] ?? "").trim() : "");
  const c: Col = (r, n) => {
    const j = col(head, n);
    return j >= 0 ? String(r[j] ?? "").trim() : "";
  };
  const list =
    source === "SHOPIFY"
      ? fromShopify(rows, g, c)
      : source === "WOO"
        ? fromWoo(rows, g, c)
        : fromSheet(rows, g, head, map);
  return list.filter((p) => p.fail || p.name || p.price || p.variants.length);
}

export type Issue = { level: "error" | "warn" | "fail"; text: string };
export interface CheckContext {
  /** Lower-cased names and SKUs that appear more than once in the file. */
  twins: Set<string>;
  /** Format short name for "Draft in Shopify". */
  sourceName: string;
}

export const isHttpUrl = (u: string) => /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(u);

export function findTwins(list: ImportProduct[]): Set<string> {
  const seen = new Map<string, number>();
  for (const p of list) {
    if (p.fail) continue;
    for (const k of [p.name && `n:${normHeader(p.name)}`, p.sku && `s:${p.sku.toLowerCase()}`])
      if (k) seen.set(k, (seen.get(k) ?? 0) + 1);
  }
  return new Set([...seen].filter(([, n]) => n > 1).map(([k]) => k));
}
export const isTwin = (p: ImportProduct, twins: Set<string>) =>
  (p.name && twins.has(`n:${normHeader(p.name)}`)) || (p.sku && twins.has(`s:${p.sku.toLowerCase()}`));

/** What's wrong with a product before import. Errors must be fixed or the product skipped. */
export function checkProduct(p: ImportProduct, ctx: CheckContext): Issue[] {
  const L = IMPORT_LIMITS;
  if (p.fail) return [{ level: "fail", text: p.fail }];
  const out: Issue[] = [];
  if (!p.name.trim()) out.push({ level: "error", text: "Name missing" });
  else if (p.name.trim().length < 2) out.push({ level: "error", text: "Name is too short" });
  if (!p.price) out.push({ level: "error", text: "Price missing" });
  else if (p.price > L.maxPrice) out.push({ level: "error", text: "Price is too high" });
  if (p.varyPrice)
    out.push({
      level: "warn",
      text: "Options have different prices. KobaCart uses one price per product: check it",
    });
  if (p.name.length > L.name)
    out.push({ level: "warn", text: `Name is over ${L.name} characters: it will be shortened` });
  if (p.description.length > L.description)
    out.push({ level: "warn", text: "Description is very long: it will be shortened" });
  const bad = p.images.filter((u) => !isHttpUrl(u)).length;
  if (bad)
    out.push({
      level: "warn",
      text:
        bad === p.images.length
          ? "Photo link isn't a web link: imports without a photo"
          : `${bad} photo link${bad === 1 ? " isn't" : "s aren't"} web links: left out`,
    });
  if (p.images.length > L.photos)
    out.push({ level: "warn", text: `${p.images.length} photos: the first ${L.photos} are kept` });
  if (p.options.length > L.options)
    out.push({ level: "warn", text: `${p.options.length} options: the first ${L.options} are kept` });
  if (p.options.some((o) => o.values.length > L.values))
    out.push({
      level: "warn",
      text: `Over ${L.values} choices in one option: the first ${L.values} are kept`,
    });
  if (p.variable && !p.variants.length)
    out.push({ level: "warn", text: "No variations found in this file: imports as one product" });
  if (p.hidden)
    out.push({
      level: "warn",
      text: `${p.hidden === "draft" ? "Draft" : p.hidden === "archived" ? "Archived" : "Not published"} in ${ctx.sourceName}: imports hidden`,
    });
  if (isTwin(p, ctx.twins))
    out.push({ level: "warn", text: "Same name or SKU as another product in this file" });
  return out;
}

/** What actually gets saved: trimmed to KobaCart's limits, web links only. */
export function finalProduct(p: ImportProduct) {
  const L = IMPORT_LIMITS;
  const sale = p.sale && p.sale < p.price ? p.sale : 0;
  return {
    name: p.name.trim().slice(0, L.name),
    /** What the buyer pays. */
    price: sale || p.price,
    /** Old price shown crossed out. */
    compareAt: sale ? p.price : null,
    stock: Math.max(0, Math.min(1_000_000, Math.floor(p.stock || 0))),
    description: p.description.slice(0, L.description),
    category: p.category.trim().slice(0, L.category),
    sku: p.sku.trim().slice(0, 64),
    images: [...new Set(p.images.filter(isHttpUrl))].slice(0, L.photos),
    options: p.options
      .slice(0, L.options)
      .map((o) => ({
        name: o.name.trim().slice(0, L.optionName),
        values: [...new Set(o.values.map((v) => v.trim().slice(0, L.value)).filter(Boolean))].slice(
          0,
          L.values,
        ),
      }))
      .filter((o) => o.name && o.values.length),
  };
}
export type FinalProduct = ReturnType<typeof finalProduct>;

/** The template sellers can download: the columns KobaCart reads, with two example rows. */
export const TEMPLATE_ROWS: string[][] = [
  IMPORT_FIELDS.map((f) => f[1]),
  [
    "Amaka Wrap Midi Dress",
    "42000",
    "38000",
    "Soft cotton wrap dress",
    "Dresses",
    "8",
    "AWM-01",
    "https://www.kobacart.com/templates/atelier/img/wrap-midi.webp",
    "S|M|L",
  ],
  ["Ankara Fabric Bundle", "36000", "", "6 yards, mixed prints", "Fabrics", "12", "AFB-02", "", ""],
];
