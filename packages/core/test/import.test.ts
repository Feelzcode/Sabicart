import { describe, expect, it } from "vitest";
import {
  autoMap,
  buildProducts,
  checkProduct,
  detectFormat,
  finalProduct,
  findTwins,
  parseCsv,
} from "../src/import";

const at = <T>(a: T[], i: number): T => {
  const v = a[i];
  if (v === undefined) throw new Error(`no item ${i}`);
  return v;
};
const load = (csv: string) => {
  const [head, ...rows] = parseCsv(csv) as [string[], ...string[][]];
  const src = detectFormat(head);
  return { src, list: buildProducts(head, rows, src, autoMap(head, src)) };
};

describe("parseCsv", () => {
  it("handles quotes, commas, line breaks and a BOM", () => {
    expect(parseCsv('﻿a,b\n"x, y","line1\nline2"\n\n"say ""hi""",2\r\n')).toEqual([
      ["a", "b"],
      ["x, y", "line1\nline2"],
      ['say "hi"', "2"],
    ]);
  });
});

describe("Shopify", () => {
  const csv = `Handle,Title,Body (HTML),Type,Published,Option1 Name,Option1 Value,Option2 Name,Option2 Value,Option3 Name,Option3 Value,Variant SKU,Variant Inventory Qty,Variant Price,Variant Compare At Price,Image Src,Variant Image,Status
scarf,Silk Scarf,"<p>Soft, light.</p><p>Hand-rolled.</p>",Scarves,TRUE,Colour,Red,,,,,S-R,4,12000,15000,https://a.test/1.jpg,,active
scarf,,,,,,Blue,,,,,S-B,2,12000,15000,https://a.test/2.jpg,,
scarf,,,,,,,,,,,,,,,https://a.test/3.jpg,,
tee,Plain Tee,<p>Cotton</p>,Tops,TRUE,Title,Default Title,,,,,T-1,9,"8,500",,,,draft
dress,Wrap Dress,,Dresses,TRUE,Size,S,,,,,D-S,1,40000,,,,active
dress,,,,,,L,,,,,D-L,2,45000,,,,
`;
  const { src, list } = load(csv);
  it("is recognised and grouped by Handle", () => {
    expect(src).toBe("SHOPIFY");
    expect(list.map((p) => p.name)).toEqual(["Silk Scarf", "Plain Tee", "Wrap Dress"]);
  });
  it("keeps options, photos and stock together", () => {
    const s = at(list, 0);
    expect(s.options).toEqual([{ name: "Colour", values: ["Red", "Blue"] }]);
    expect(s.images).toHaveLength(3);
    expect(s.stock).toBe(6);
    expect(s.description).toBe("Soft, light.\n\nHand-rolled.".replace("\n\n", "\n"));
    expect(finalProduct(s)).toMatchObject({ price: 12000, compareAt: 15000 });
  });
  it("reads a default-title product as one plain product, hidden when draft", () => {
    const t = at(list, 1);
    expect(t.options).toEqual([]);
    expect(t.price).toBe(8500);
    expect(t.hidden).toBe("draft");
  });
  it("flags options with different prices", () => {
    const d = at(list, 2);
    expect(d.varyPrice).toBe(true);
    expect(d.price).toBe(40000);
    expect(
      checkProduct(d, { twins: findTwins(list), sourceName: "Shopify" }).some((i) =>
        /different prices/.test(i.text),
      ),
    ).toBe(true);
  });
});

describe("WooCommerce", () => {
  const csv = `ID,Type,SKU,Name,Published,Description,Stock,Sale price,Regular price,Categories,Images,Parent,Attribute 1 name,Attribute 1 value(s)
5,variable,CAP,Bucket Hat,1,"Reversible, washable",,,,"Accessories > Hats","https://a.test/h1.jpg, https://a.test/h2.jpg",,Size,"S, M"
6,variation,CAP-S,Bucket Hat - S,1,,3,,7000,,,id:5,Size,S
7,variation,CAP-M,Bucket Hat - M,1,,1,,7000,,,CAP,Size,M
8,simple,BND,Bundle,0,,12,30000,34000,Fabrics,,,,
9,grouped,GRP,Gift Set,1,,,,,,,,,
10,variation,X,Orphan,1,,1,,5000,,,id:99,Size,S
`;
  const { src, list } = load(csv);
  it("joins variations to parents by ID or SKU", () => {
    expect(src).toBe("WOO");
    const h = at(
      list.filter((p) => p.name === "Bucket Hat"),
      0,
    );
    expect(h.variants).toHaveLength(2);
    expect(h.options[0]).toEqual({ name: "Size", values: ["S", "M"] });
    expect(h.stock).toBe(4);
    expect(h.category).toBe("Hats");
    expect(h.images).toHaveLength(2);
  });
  it("reads sale prices and unpublished products", () => {
    const b = at(
      list.filter((p) => p.name === "Bundle"),
      0,
    );
    expect(finalProduct(b)).toMatchObject({ price: 30000, compareAt: 34000 });
    expect(b.hidden).toBe("unpublished");
  });
  it("fails grouped products and orphan variations", () => {
    expect(list.find((p) => p.name === "Gift Set")?.fail).toMatch(/Grouped/);
    expect(list.find((p) => p.name === "Orphan")?.fail).toMatch(/parent/);
  });
});

describe("plain spreadsheet", () => {
  it("matches common headers and trims to limits", () => {
    const { src, list } = load(
      `Product Title,Amount,Discount Price,Qty,Photo URL,Sizes\nKaftan,"₦25,000",20000,3,https://a.test/k.jpg|notalink,S|M|M\n`,
    );
    expect(src).toBe("SHEET");
    const f = finalProduct(at(list, 0));
    expect(f).toMatchObject({
      name: "Kaftan",
      price: 20000,
      compareAt: 25000,
      stock: 3,
      images: ["https://a.test/k.jpg"],
    });
    expect(f.options).toEqual([{ name: "Sizes", values: ["S", "M"] }]);
  });
  it("needs a name and price", () => {
    const { list } = load(`Name,Price\n,5000\nThing,\n`);
    const ctx = { twins: new Set<string>(), sourceName: "your file" };
    expect(checkProduct(at(list, 0), ctx)[0]?.text).toBe("Name missing");
    expect(checkProduct(at(list, 1), ctx)[0]?.text).toBe("Price missing");
  });
});

describe("our template", () => {
  it("matches every column of the KobaCart template", async () => {
    const { TEMPLATE_ROWS, autoMap: am } = await import("../src/import");
    const head = TEMPLATE_ROWS[0] as string[];
    expect(Object.values(am(head, "SHEET")).every((j) => j >= 0)).toBe(true);
  });
});
