/*
 * Preview only. Builds window.SC in exactly the shape the live storefront sends, so the Pro
 * templates run on store data the same way they will live, and stands in for the order server
 * (orders, Paystack, verification) so the real KobaCart checkout can be tried here.
 * On live, window.SC comes from the server and this file is not used.
 */
(() => {
  const U = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=70`;
  const ZONES = [
    { n: "Lagos Mainland", fee: 2500, pickup: false, m: "FIXED", lo: null, hi: null, eta: "1–2 days", areas: ["Yaba", "Surulere", "Ikeja"], addr: null },
    { n: "Lekki / Island", fee: 4000, pickup: false, m: "FIXED", lo: null, hi: null, eta: "1–3 days", areas: ["Lekki", "VI", "Ikoyi"], addr: null },
    { n: "Pickup in Yaba", fee: 0, pickup: true, m: "PICKUP", lo: null, hi: null, eta: "Ready in 1 day", areas: [], addr: "12 Herbert Macaulay Way, Yaba" },
  ];
  const store = (name, slug, desc, bank) => ({
    name, slug, desc, logo: null, wa: "2348000000000", email: "hello@example.com", address: "Lagos",
    currency: "NGN", locale: "en-NG", prefix: "234", freeMin: null, zones: ZONES,
    bank: { bankName: "DEMO BANK · do not pay", accountNumber: "0000000000", accountName: bank },
    cardSoon: false, pay: { online: true, transfer: true, first: "ONLINE", own: false, protect: true },
    returns: "Exchanges within 7 days", delivery: "Delivery to Lagos Mainland, Lekki / Island and more", pickup: true,
  });
  const P = (id, n, p, c, img, extra = {}) => ({ id, n, p, was: null, c, img, sum: "", f: [], d: "", o: [], stock: null, isNew: false, ...extra });
  const DATA = {
    fashion: {
      store: store("Zaria & Co. RTW", "zaria-co", "Ready-to-wear and made-to-measure in Lagos.", "Zaria & Co. (demo)"),
      cats: ["Dresses", "Two-pieces", "Accessories"],
      products: [
        P("floral-occasion-gown", "Floral Occasion Gown", 68000, "Dresses", [U("photo-1625646741211-711bdd65c570")], {
          isNew: true, stock: 6, sum: "Floor-length gown with a soft A-line skirt. Made to order in 4–5 days.",
          o: [{ t: "Fabric", v: ["Silk-cotton", "Premium Ankara", "Pure silk"], a: [0, 0, 18000] }, { t: "Size", v: ["S", "M", "L", "XL", "Custom"], a: [0, 0, 0, 0, 5000] }],
          ex: [["48-hour express tailoring", 10000], ["Gift wrap and a note", 1500]],
          qs: [["Date you need it", "date", 0, "The day of your event"], ["Measurements", "long", 0, "e.g. Bust 38, waist 30, hips 42, in inches"]],
        }),
        P("sunday-statement-dress", "Sunday Statement Dress", 54000, "Dresses", [U("photo-1696962678565-bee84e6b9cb6")], {
          isNew: true, stock: 2, sum: "Structured midi with puff sleeves.",
          o: [{ t: "Size", v: ["S", "M", "L", "XL"] }], ex: [["48-hour express tailoring", 10000]],
        }),
        P("colour-block-day-dress", "Colour-Block Day Dress", 47000, "Dresses", [U("photo-1709809081557-78f803ce93a0")], {
          was: 52000, stock: 0, sum: "Easy day dress in bold colour blocks.", o: [{ t: "Size", v: ["S", "M", "L"] }],
        }),
        P("ankara-head-wrap", "Ankara Head Wrap", 8500, "Accessories", [], { stock: 12, sum: "Ready to tie, matches our Ankara pieces." }),
      ],
    },
    cakes: {
      store: store("Sweet Crumbs", "sweet-crumbs", "Celebration cakes and pastries, baked to order in Lagos.", "Sweet Crumbs (demo)"),
      cats: ["Celebration cakes", "Cupcakes", "Small chops"],
      products: [
        P("celebration-cake", "Celebration Cake", 25000, "Celebration cakes", [U("photo-1562777717-dc6984f65a63")], {
          isNew: true, sum: "Two layers, buttercream finish. Order at least 48 hours ahead.",
          o: [{ t: "Size", v: ["Standard", "Medium", "Large"], a: [0, 8000, 16000] }, { t: "Flavour", v: ["Vanilla", "Chocolate", "Red velvet"], a: [0, 2000, 3000] }],
          ex: [["Extra layer", 6000], ["Candles and topper", 2500]],
          qs: [["Date you need it", "date", 1, "Order at least 48 hours ahead"], ["Message on the cake", "text", 0, "e.g. Happy 30th Ada"], ["Allergies", "long", 0, ""]],
        }),
        P("cupcake-box", "Cupcake Box", 12000, "Cupcakes", [U("photo-1621857584544-9e3d52a650df")], {
          isNew: true, sum: "Swirled buttercream cupcakes in a gift box.",
          o: [{ t: "Box", v: ["6 pieces", "12 pieces"], a: [0, 10000] }, { t: "Flavour", v: ["Vanilla", "Chocolate", "Red velvet"], a: [0, 0, 1500] }],
          qs: [["Date you need it", "date", 1, ""], ["Message on the box", "text", 0, "e.g. Congrats Tolu"]],
        }),
        P("cream-frosted-cake", "Cream Frosted Cake", 22000, "Celebration cakes", [U("photo-1728994062543-74a1dc2c9392")], {
          stock: 3, sum: "Light sponge with fresh cream.", o: [{ t: "Size", v: ["Standard", "Medium"], a: [0, 8000] }],
          qs: [["Date you need it", "date", 1, ""]],
        }),
        P("meat-pie-pack", "Meat Pie Pack", 6000, "Small chops", [], { stock: 20, sum: "Six flaky meat pies." }),
      ],
    },
  };
  const ind = document.documentElement.dataset.ind;
  const d = DATA[ind];
  if (!d) return;
  window.SC = { store: d.store, products: d.products, cats: d.cats, base: "", open: null };

  /* Stand-in for the order server, preview only. */
  const realFetch = window.fetch.bind(window);
  let n = 1000 + Math.floor(Math.random() * 800);
  const prefix = d.store.name.slice(0, 2).toUpperCase();
  const json = (o, s = 200) => Promise.resolve(new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } }));
  const here = () => location.href.split(/[?#]/)[0];
  window.fetch = (url, opt) => {
    const u = String(url);
    if (!u.includes("/api/store/")) return realFetch(url, opt);
    const body = opt && opt.body ? JSON.parse(opt.body) : {};
    const m = u.match(/\/orders(?:\/([^/?]+))?/);
    if (!m) return json({ error: "Not available in the preview" }, 404);
    if (!m[1]) {
      const ref = `${prefix}-${++n}`, token = "p".repeat(32);
      const lines = body.items.map((i) => {
        const p = d.products.find((x) => x.id === i.id);
        return { q: i.q, unit: window.SC_UNIT ? window.SC_UNIT(p, i.o, i.ex) : p.p };
      });
      const zone = d.store.zones[body.zone || 0];
      const total = lines.reduce((a, l) => a + l.unit * l.q, 0) + (zone && !zone.pickup ? zone.fee : 0);
      try { sessionStorage.setItem("sim-order", JSON.stringify({ ref, total })); } catch (e) {}
      if (body.pay === "ONLINE")
        return json({ reference: ref, token, total, method: "PAYSTACK", summary: "",
          payUrl: `/templates/pay-sim/index.html#${encodeURIComponent(JSON.stringify({ back: here(), ref, token, total, store: d.store.name }))}` });
      return json({ reference: ref, token, total, method: "BANK_TRANSFER", summary: "" });
    }
    const ref = decodeURIComponent(m[1]);
    let o = {};
    try { o = JSON.parse(sessionStorage.getItem("sim-order") || "{}"); } catch (e) {}
    if (body.action === "verify") {
      const r = sessionStorage.getItem("sim-result") || "cancelled";
      return json({ status: r === "success" ? "paid" : r, reference: ref, total: o.total, track: r === "success" ? "#" : undefined });
    }
    if (body.action === "retry")
      return json({ status: "redirect", payUrl: `/templates/pay-sim/index.html#${encodeURIComponent(JSON.stringify({ back: here(), ref, token: body.token, total: o.total, store: d.store.name }))}` });
    if (body.action === "ticket") return json({ ticket: null });
    return json({ ok: true });
  };
})();
