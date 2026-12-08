/* SabiCart storefront runtime: shared helpers and checkout for every template. */
(() => {
  const SC = window.SC;
  if (!SC) return;
  const S = SC.store;
  const fmt = new Intl.NumberFormat(S.locale || "en-NG", { style: "currency", currency: S.currency, maximumFractionDigits: 0 });
  SC.N = (n) => fmt.format(Math.round(Number(n) || 0));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  /** Resized image URL. Cloudinary photos get the right size for the screen. */
  SC.img = (url, w) => {
    if (!url) return "";
    if (url.includes("res.cloudinary.com") && url.includes("/image/upload/"))
      return url.replace("/image/upload/", `/image/upload/f_auto,q_auto,c_limit,w_${w || 1200}/`);
    return url;
  };
  SC.byId = (id) => SC.products.find((p) => p.id === id);
  /** Looks up a product photo by "<id>" (first photo) or "<id>~<n>". Returns null for template art. */
  SC.pic = (key, small) => {
    const [id, n] = String(key).split("~");
    const p = SC.byId(id);
    if (!p || !p.img.length) return p ? SC.placeholder : null;
    return SC.img(p.img[Math.min(+n || 0, p.img.length - 1)], small ? 600 : 1400);
  };
  SC.placeholder =
    "data:image/svg+xml," +
    encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 5"><rect width="4" height="5" fill="#ECEAE6"/></svg>');
  SC.link = (id) => `${SC.base}/p/${encodeURIComponent(id)}`;
  // Keep the address bar in step with the product a buyer is looking at, so links can be shared.
  SC.track = (id) => {
    try {
      const want = id ? SC.link(id) : SC.base || "/";
      if (location.pathname !== want) history.replaceState(history.state, "", want + location.hash);
    } catch (e) {}
  };

  /* ---------- Checkout ---------- */
  const css = `
#scx{position:fixed;inset:0;z-index:2147483000;display:none;font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#14161A}
#scx.on{display:block}#scx *{box-sizing:border-box}
#scx .scx-bg{position:absolute;inset:0;background:rgba(10,14,20,.55);animation:scf .2s}
#scx .scx-pn{position:absolute;left:50%;bottom:0;transform:translateX(-50%);width:min(560px,100%);max-height:94dvh;overflow:auto;background:#fff;border-radius:20px 20px 0 0;padding:22px 20px calc(22px + env(safe-area-inset-bottom));box-shadow:0 -10px 40px rgba(0,0,0,.2);animation:scu .28s cubic-bezier(.2,.8,.2,1)}
@media(min-width:700px){#scx .scx-pn{top:50%;bottom:auto;transform:translate(-50%,-50%);border-radius:20px;animation:scf .2s}}
@keyframes scu{from{transform:translate(-50%,40px);opacity:0}}@keyframes scf{from{opacity:0}}
#scx h3{margin:0 0 14px;font-size:21px;font-weight:700;letter-spacing:-.01em}
#scx .scx-x{position:absolute;right:12px;top:12px;width:38px;height:38px;border:0;border-radius:50%;background:#F1F2F4;font-size:16px;cursor:pointer;color:#14161A}
#scx .scx-it{display:flex;gap:12px;align-items:center;padding:10px 0;border-bottom:1px solid #EEF0F2}
#scx .scx-it img{width:52px;height:60px;object-fit:cover;border-radius:10px;background:#F1F2F4;flex:none}
#scx .scx-it span{flex:1;min-width:0}#scx .scx-it b{display:block;font-weight:600;font-size:14.5px}#scx .scx-it small{color:#6B7280;font-size:13px}
#scx label{display:block;font-weight:600;font-size:13.5px;margin:14px 0 6px}
#scx input,#scx select,#scx textarea{width:100%;height:48px;border:1px solid #D7DBE0;border-radius:12px;padding:0 14px;font:inherit;font-size:16px;background:#fff;color:#14161A}
#scx textarea{height:76px;padding:12px 14px;resize:vertical}
#scx input:focus,#scx select:focus,#scx textarea:focus{outline:2px solid #14161A;outline-offset:1px}
#scx .scx-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:420px){#scx .scx-two{grid-template-columns:1fr}}
#scx .scx-tot{margin:16px 0 4px;padding-top:6px}#scx .scx-tot div{display:flex;justify-content:space-between;padding:4px 0;color:#4B5563}#scx .scx-tot .scx-g{font-weight:700;font-size:18px;color:#14161A;border-top:1px solid #EEF0F2;margin-top:6px;padding-top:10px}
#scx .scx-btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;height:52px;border:0;border-radius:14px;font:inherit;font-weight:700;font-size:16px;cursor:pointer;text-decoration:none;margin-top:12px}
#scx .scx-pri{background:#14161A;color:#fff}#scx .scx-wa{background:#16A34A;color:#fff}#scx .scx-gh{background:#F1F2F4;color:#14161A}
#scx .scx-err{color:#B91C1C;font-size:14px;margin-top:10px;min-height:1px}
#scx .scx-nt{font-size:13px;color:#6B7280;margin-top:10px;text-align:center}
#scx .scx-bank{border:1px solid #E5E7EB;border-radius:14px;padding:4px 14px;margin:6px 0 4px}
#scx .scx-bank div{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:11px 0;border-bottom:1px solid #F1F2F4}#scx .scx-bank div:last-child{border:0}
#scx .scx-bank span{color:#6B7280;font-size:13.5px}#scx .scx-bank b{font-weight:700;text-align:right}
#scx .scx-cp{border:1px solid #D7DBE0;background:#fff;border-radius:999px;padding:4px 10px;font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;margin-left:8px;color:#14161A}
#scx .scx-ok{text-align:center;padding:8px 0}#scx .scx-ok i{display:grid;place-items:center;width:60px;height:60px;margin:6px auto 12px;border-radius:50%;background:#DCFCE7;color:#16A34A;font-style:normal;font-size:28px;font-weight:700}
#scx .scx-ok p{color:#4B5563;margin:6px 0}
`;
  let root, items = [], done = null, closed = null, step = "form", form = {}, ref = "";
  const mount = () => {
    if (root) return;
    const st = document.createElement("style");
    st.textContent = css;
    document.head.appendChild(st);
    root = document.createElement("div");
    root.id = "scx";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Checkout");
    document.body.appendChild(root);
    root.addEventListener("click", onClick);
    root.addEventListener("change", (e) => {
      if (e.target.id === "scz") {
        keep();
        draw();
      }
    });
    addEventListener("keydown", (e) => {
      if (e.key === "Escape" && root.classList.contains("on")) close();
    });
  };
  const zones = () => S.zones || [];
  const sub = () => items.reduce((a, i) => a + i.p * i.q, 0);
  const zone = () => zones()[+form.z || 0];
  const fee = () => {
    const z = zone();
    if (!z || z.pickup) return 0;
    if (S.freeMin != null && sub() >= S.freeMin) return 0;
    return z.fee;
  };
  const keep = () => {
    for (const k of ["z", "nm", "ph", "ad", "nt"]) {
      const el = root.querySelector(`#sc${k}`);
      if (el) form[k] = el.value;
    }
  };
  const lines = () =>
    items.map((i) => `• ${i.q} × ${i.n}${i.o ? ` (${i.o})` : ""} — ${SC.N(i.p * i.q)}`).join("\n");
  const message = (paid) => {
    const z = zone();
    return [
      `Hello ${S.name}, I'd like to order:`,
      "",
      lines(),
      "",
      `Subtotal: ${SC.N(sub())}`,
      z ? `${z.pickup ? "Pickup" : `Delivery (${z.n})`}: ${fee() ? SC.N(fee()) : "Free"}` : null,
      `Total: ${SC.N(sub() + fee())}`,
      `Reference: ${ref}`,
      "",
      `Name: ${form.nm}`,
      `Phone: ${form.ph}`,
      z && !z.pickup ? `Address: ${form.ad}` : null,
      form.nt ? `Note: ${form.nt}` : null,
      paid ? "\nI've paid by bank transfer. My receipt is attached." : null,
    ]
      .filter((x) => x !== null)
      .join("\n");
  };
  const waUrl = (paid) => `https://wa.me/${S.wa}?text=${encodeURIComponent(message(paid))}`;
  const mailUrl = (paid) =>
    `mailto:${S.email}?subject=${encodeURIComponent(`Order ${ref}`)}&body=${encodeURIComponent(message(paid))}`;
  const sendUrl = (paid) => (S.wa ? waUrl(paid) : mailUrl(paid));
  const sendLabel = (t) => (S.wa ? `${t} on WhatsApp` : `${t} by email`);

  function draw() {
    const z = zone();
    if (step === "form") {
      root.innerHTML = `<div class="scx-bg" data-x></div><div class="scx-pn"><button class="scx-x" data-x aria-label="Close">✕</button><h3>Checkout</h3>
${items.map((i) => `<div class="scx-it"><img src="${esc(i.img || SC.placeholder)}" alt=""><span><b>${esc(i.n)}</b><small>${i.o ? `${esc(i.o)} · ` : ""}Qty ${i.q}</small></span><b>${SC.N(i.p * i.q)}</b></div>`).join("")}
${zones().length ? `<label for="scz">Delivery or pickup</label><select id="scz">${zones().map((x, k) => `<option value="${k}" ${k === (+form.z || 0) ? "selected" : ""}>${esc(x.n)} · ${x.pickup || (S.freeMin != null && sub() >= S.freeMin) || !x.fee ? "Free" : SC.N(x.fee)}</option>`).join("")}</select>` : ""}
<div class="scx-two"><div><label for="scnm">Full name</label><input id="scnm" autocomplete="name" value="${esc(form.nm)}"></div><div><label for="scph">Phone number</label><input id="scph" type="tel" inputmode="tel" autocomplete="tel" value="${esc(form.ph)}"></div></div>
${z && !z.pickup ? `<label for="scad">Delivery address</label><input id="scad" autocomplete="street-address" value="${esc(form.ad)}">` : z && z.pickup && S.address ? `<p class="scx-nt" style="text-align:left">Pickup at ${esc(S.address)}</p>` : ""}
<label for="scnt">Note for the seller (optional)</label><textarea id="scnt">${esc(form.nt)}</textarea>
<div class="scx-tot"><div><span>Subtotal</span><span>${SC.N(sub())}</span></div>${z ? `<div><span>${z.pickup ? "Pickup" : "Delivery"}</span><span>${fee() ? SC.N(fee()) : "Free"}</span></div>` : ""}<div class="scx-g"><span>Total</span><span>${SC.N(sub() + fee())}</span></div></div>
<div class="scx-err" id="scerr" role="alert"></div>
<button class="scx-btn scx-pri" data-next>${S.bank ? "Continue to payment" : sendLabel("Send order")}</button>
<p class="scx-nt">${S.bank ? "Pay by bank transfer to the seller, then send your receipt." : S.cardSoon ? "Card payment is coming soon. The seller confirms your order and how to pay." : "The seller confirms your order and how to pay."}</p></div>`;
    } else if (step === "bank") {
      const b = S.bank;
      root.innerHTML = `<div class="scx-bg" data-x></div><div class="scx-pn"><button class="scx-x" data-x aria-label="Close">✕</button><h3>Pay by bank transfer</h3>
<p style="margin:0 0 10px;color:#4B5563">Transfer <b style="color:#14161A">${SC.N(sub() + fee())}</b> to ${esc(S.name)}:</p>
<div class="scx-bank"><div><span>Bank</span><b>${esc(b.bankName)}</b></div><div><span>Account number</span><b>${esc(b.accountNumber)}<button class="scx-cp" data-copy="${esc(b.accountNumber)}">Copy</button></b></div><div><span>Account name</span><b>${esc(b.accountName)}</b></div><div><span>Amount</span><b>${SC.N(sub() + fee())}<button class="scx-cp" data-copy="${Math.round(sub() + fee())}">Copy</button></b></div><div><span>Transfer note</span><b>${esc(ref)}<button class="scx-cp" data-copy="${esc(ref)}">Copy</button></b></div></div>
<a class="scx-btn ${S.wa ? "scx-wa" : "scx-pri"}" href="${esc(sendUrl(true))}" target="_blank" rel="noopener" data-sent>${sendLabel("I've paid · Send receipt")}</a>
<a class="scx-btn scx-gh" href="${esc(sendUrl(false))}" target="_blank" rel="noopener" data-sent>${sendLabel("Send order first")}</a>
<button class="scx-btn scx-gh" data-back style="background:none">← Back</button></div>`;
    } else {
      root.innerHTML = `<div class="scx-bg" data-x></div><div class="scx-pn"><button class="scx-x" data-x aria-label="Close">✕</button><div class="scx-ok"><i>✓</i><h3>Order sent</h3><p>Your reference is <b>${esc(ref)}</b>.</p><p>${esc(S.name)} will confirm your order${S.wa ? " on WhatsApp" : ""}. Keep this reference in case you need it.</p><button class="scx-btn scx-pri" data-x>Keep shopping</button></div></div>`;
    }
  }
  function onClick(e) {
    const t = e.target.closest("[data-x],[data-next],[data-back],[data-copy],[data-sent]");
    if (!t) return;
    const d = t.dataset;
    if ("x" in d) close();
    else if ("back" in d) {
      step = "form";
      draw();
    } else if ("copy" in d) {
      navigator.clipboard?.writeText(d.copy).then(() => {
        t.textContent = "Copied";
        setTimeout(() => (t.textContent = "Copy"), 1500);
      });
    } else if ("next" in d) {
      keep();
      const z = zone();
      const phone = (form.ph || "").replace(/[^\d+]/g, "");
      const err = !form.nm?.trim()
        ? "Please add your name."
        : phone.length < 7
          ? "Please add a phone number the seller can reach."
          : z && !z.pickup && !form.ad?.trim()
            ? "Please add your delivery address."
            : "";
      if (err) {
        root.querySelector("#scerr").textContent = err;
        return;
      }
      if (S.bank) {
        step = "bank";
        draw();
      } else {
        open(sendUrl(false), "_blank", "noopener");
        finish();
      }
    } else if ("sent" in d) setTimeout(finish, 300);
  }
  function finish() {
    step = "done";
    draw();
    const f = done;
    done = null;
    closed = null;
    try {
      f?.();
    } catch (e) {}
  }
  function close() {
    root.classList.remove("on");
    document.documentElement.style.overflow = "";
    const c = closed;
    closed = null;
    try {
      c?.();
    } catch (e) {}
  }
  /** items: [{n, p, q, o, img}]; onDone clears the template's bag; onClose runs if the buyer backs out. */
  SC.checkout = (list, onDone, onClose) => {
    mount();
    items = list.filter((i) => i && i.q > 0);
    if (!items.length) return;
    done = onDone || null;
    closed = onClose || null;
    step = "form";
    ref = `${S.prefix}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    root.classList.add("on");
    document.documentElement.style.overflow = "hidden";
    draw();
    setTimeout(() => root.querySelector("#scnm")?.focus({ preventScroll: true }), 50);
  };
})();
(() => {
  const SC = window.SC;
  if (!SC) return;
  const S = SC.store;
  /** Featured product for hero spots: the first product that has a photo. */
  SC.hero = SC.products.find((p) => p.img.length) || null;
  /** Up to n categories with a cover photo and count, for category tiles. */
  SC.tiles = (n) =>
    SC.cats.slice(0, n || 4).map((c) => {
      const ps = SC.products.filter((p) => p.c === c);
      const ph = ps.find((p) => p.img.length);
      return { c, n: ps.length, img: ph ? SC.img(ph.img[0], 700) : SC.placeholder, id: ph ? ph.id : null };
    });
  /** Short, true selling points from the store's own settings. */
  SC.perks = [S.delivery, S.pickup ? "Pickup available" : null, S.returns].filter(Boolean);
  /** All option groups merged into one picker, for templates that show a single option row. */
  SC.oneOpt = (o) => {
    if (!o || !o.length) return null;
    if (o.length === 1) return { t: o[0].t, v: o[0].v.slice() };
    let combos = [[]];
    for (const g of o) combos = combos.flatMap((c) => g.v.map((v) => [...c, v]));
    if (combos.length > 24) return { t: o[0].t, v: o[0].v.slice() };
    return { t: o.map((g) => g.t).join(" / "), v: combos.map((c) => c.join(" / ")) };
  };
  SC.initials = S.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
})();
(() => {
  const SC = window.SC;
  if (!SC) return;
  const S = SC.store;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  SC.esc = esc;
  /** Description paragraphs (and key facts) as HTML. */
  SC.descHtml = (p, withFacts) =>
    (p.d ? esc(p.d).split(/\n\s*\n/).map((x) => `<p>${x.replace(/\n/g, "<br>")}</p>`).join("") : p.sum ? `<p>${esc(p.sum)}</p>` : "") +
    (withFacts && p.f && p.f.length ? `<ul>${p.f.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "");
  /** Delivery areas and fees as HTML, for product-page "Delivery" sections. */
  SC.zonesHtml = () =>
    (S.zones.length
      ? `<p>${S.zones.map((z) => `${esc(z.n)}: ${z.pickup || !z.fee ? "Free" : SC.N(z.fee)}`).join(" · ")}</p>`
      : "<p>The seller confirms delivery after you order.</p>") +
    (S.freeMin != null ? `<p>Free delivery on orders over ${SC.N(S.freeMin)}.</p>` : "");
  SC.returnsHtml = () => `<p>${esc(S.returns || "Ask the seller about returns before you order.")}</p>`;
  /** Short label of the product's option row (single-row templates). */
  SC.optLabel = (p) => (p && p.ot) || "Size";
})();
