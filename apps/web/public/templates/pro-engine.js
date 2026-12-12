/*
 * KobaCart Pro template, store-data version. Reads window.SC (the store's own products,
 * prices, photos, choices, extras, questions and categories) and hands the bag to the shared
 * KobaCart checkout (SC.checkout), so delivery, Paystack, bank transfer, the Back button and
 * order snapshots work exactly as on every other template.
 */
(() => {
  const SC = window.SC;
  if (!SC || !SC.store) return;
  window.SC_UNIT = SC.unit;
  const S = SC.store, $ = (id) => document.getElementById(id), N = SC.N;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const ind = document.documentElement.dataset.ind;
  /* Industry presets: colours and wording only. Everything else comes from the store. */
  const PRESET = {
    fashion: { ac: "#ffa51f", tab: "Fashion" },
    cakes: { ac: "#fdba74", tab: "Cakes & Pastries" },
  };
  const c = PRESET[ind] || PRESET.fashion;
  const FEE = "Pro template · included in Pro, ₦8,500 on Growth";
  const P = SC.products;
  /* Style (Spotlight, Boutique, Express) and colour come from the store's Customise settings. */
  const STY = { spotlight: 1, boutique: 2, express: 3 };
  let look = SC.look || {};
  let l = STY[look.pstyle] || 1, cur = null, cat = "", bag = [], hi = 0;
  const demo = !!document.querySelector("script[data-demo]");
  const pic = (p, w) =>
    `<span class="pic">${p.img[0] ? `<img src="${esc(SC.img(p.img[0], w || 900))}" alt="${esc(p.n)}" loading="lazy" decoding="async" onerror="this.remove()">` : `<span class="nopic">${esc(p.n.charAt(0))}</span>`}</span>`;
  const soldOut = (p) => p.stock !== null && p.stock <= 0;
  const from = (p) => ((p.o || []).some((g) => (g.a || []).some((x) => x > 0)) ? "From " : "");
  const priceLine = (p) => `${from(p)}${N(p.p)}${p.was && p.was > p.p ? ` <s>${N(p.was)}</s>` : ""}${soldOut(p) ? ' <em class="so">Sold out</em>' : ""}`;
  const wa = (m) => (S.wa ? `https://wa.me/${S.wa}?text=${encodeURIComponent(m)}` : "#");

  function render() {
    document.body.dataset.l = l;
    if (look.acc) document.body.style.removeProperty("--ac");
    else document.body.style.setProperty("--ac", l == 1 ? c.ac : l == 2 ? "#e9c9a6" : "#a7d8ff");
    $("name").textContent = S.name;
    if (!demo) document.querySelector(".admin")?.remove();
    else {
      $("fee").textContent = FEE;
      $("styles").innerHTML = ["Spotlight", "Boutique", "Express"].map((n, k) => `<button class="${l == k + 1 ? "on" : ""}" data-style="${k + 1}">${n}</button>`).join(" ");
    }
    const heroP = [...P.filter((p) => p.isNew && p.img.length), ...P.filter((p) => !p.isNew && p.img.length)].slice(0, 3);
    $("hero").innerHTML = heroP.map((p) => `<button data-view="${esc(p.id)}">${pic(p, 1200)}<span>${esc(p.n)}<br>${from(p)}${N(p.p)}</span></button>`).join("");
    $("hero").scrollLeft = 0;
    hi = 0;
    $("cats").innerHTML = SC.cats.length > 1 ? ["", ...SC.cats].map((x) => `<button class="${cat === x ? "on" : ""}" data-cat="${esc(x)}">${x ? esc(x) : "All"}</button>`).join("") : "";
    $("chat").href = wa(`Hello ${S.name}, I have a question.`);
    list();
    count();
  }
  function list() {
    const q = $("q").value.toLowerCase().trim(), d = +$("sort").value;
    let a = P.filter((p) => (!cat || p.c === cat) && (p.n.toLowerCase().includes(q) || p.c.toLowerCase().includes(q)));
    if (d) a = a.slice().sort((x, y) => d * (x.p - y.p));
    $("hero").hidden = !!q || !!cat;
    $("grid").innerHTML =
      a.map((p) => `<button class="item${soldOut(p) ? " out" : ""}" data-view="${esc(p.id)}">${pic(p, 700)}<div><b>${esc(p.n)}</b><br>${priceLine(p)}</div></button>`).join("") ||
      "<p>Nothing matches. Try another word or message the seller.</p>";
  }
  function open_(h) {
    $("dlg").innerHTML = '<button data-close>Close</button>' + h;
    if (!$("dlg").open) $("dlg").showModal();
  }
  const today = () => SC.today();
  function view(id) {
    const p = SC.byId(id);
    if (!p) return;
    cur = p;
    const groups = (p.o || []).map((g, gi) => `<label>${esc(g.t)}<select data-g="${gi}">${g.v.map((v, j) => `<option value="${esc(v)}">${esc(v)}${g.a && g.a[j] ? ` (+${N(g.a[j])})` : ""}</option>`).join("")}</select></label>`).join("");
    const extras = (p.ex || []).map((x, j) => `<label class="row">${esc(x[0])} (+${N(x[1])})<input type="checkbox" data-ex="${j}"></label>`).join("");
    const qs = (p.qs || []).map((q, j) => {
      const id2 = `q${j}`, hint = q[3] ? `<small class="hint">${esc(q[3])}</small>` : "";
      const lab = `<span class="qh"><span>${esc(q[0])}</span><i class="rq">${q[2] ? "Required" : "Optional"}</i></span>`;
      const inp = q[1] === "long" ? `<textarea id="${id2}" data-q="${j}" rows="3" maxlength="500" placeholder="${q[3] ? "Type your answer" : "Anything the seller should know"}"></textarea>`
        : q[1] === "date" ? `<input id="${id2}" data-q="${j}" type="date" min="${today()}">`
        : `<input id="${id2}" data-q="${j}" maxlength="120" placeholder="${q[3] ? "Type your answer" : "Anything the seller should know"}">`;
      return `<label for="${id2}">${lab}${hint}${inp}</label>`;
    }).join("");
    const maxQ = p.stock === null ? 10 : Math.max(1, Math.min(10, p.stock));
    const stockNote = soldOut(p) ? `${esc(S.name)} is out of this right now.` : p.stock !== null && p.stock <= 5 ? `Only ${p.stock} left` : "In stock";
    open_(`${pic(p, 900)}<h2>${esc(p.n)}</h2>${p.sum ? `<p class="sum">${esc(p.sum)}</p>` : ""}<div id="cfg">${groups}${extras}${qs}${soldOut(p) ? "" : `<label>Quantity: <b id="o_q">1</b><input type="range" data-qty min="1" max="${maxQ}" step="1" value="1"></label>`}</div><h2 id="price"></h2><p id="note">${stockNote}</p><p id="err" class="err" role="alert"></p>${soldOut(p) ? `<a class="btn wide" target="_blank" rel="noopener" href="${wa(`Hello ${S.name}, is ${p.n} coming back?`)}">Ask when it’s back</a>` : '<button class="main wide" data-add>Add to bag</button>'}`);
    price();
  }
  const chosen = () => {
    const o = [...document.querySelectorAll("#cfg [data-g]")].map((e) => e.value).join(" / ");
    const ex = [...document.querySelectorAll("#cfg [data-ex]:checked")].map((e) => cur.ex[+e.dataset.ex][0]);
    const a = (cur.qs || []).map((_, j) => ($(`q${j}`)?.value || "").trim());
    const qEl = document.querySelector("#cfg [data-qty]");
    return { o, ex, a, q: qEl ? +qEl.value : 1 };
  };
  function price() {
    if (!cur || !$("price")) return 0;
    const v = chosen();
    if ($("o_q")) $("o_q").textContent = v.q;
    const unit = SC.unit(cur, v.o, v.ex);
    $("price").textContent = N(unit * v.q);
    return unit;
  }
  function add() {
    const v = chosen();
    for (const [j, q] of (cur.qs || []).entries()) {
      const a = v.a[j], el = $(`q${j}`);
      const msg = q[2] && !a ? `Please add ${q[0].charAt(0).toLowerCase()}${q[0].slice(1)}.` : q[1] === "date" && a && a < today() ? "Pick today or a later date." : "";
      if (msg) {
        $("err").textContent = msg;
        el.classList.add("bad");
        el.focus();
        el.scrollIntoView({ block: "center", behavior: "smooth" });
        return;
      }
    }
    bag.push({ id: cur.id, n: cur.n, p: SC.unit(cur, v.o, v.ex), q: v.q, o: v.o, ex: v.ex, a: v.a, img: cur.img[0] ? SC.img(cur.img[0], 240) : "" });
    count();
    $("dlg").close();
  }
  const sum = () => bag.reduce((x, y) => x + y.p * y.q, 0);
  const count = () => ($("bagBtn").textContent = `Bag (${bag.reduce((x, y) => x + y.q, 0)}) · ${N(sum())}`);
  function showBag() {
    if (!bag.length) return open_("<h2>Your bag is empty</h2><p>Tap a product to add it.</p>");
    open_(
      "<h2>Your bag</h2>" +
        bag.map((b, k) => `<p class="bl"><span><b>${esc(b.n)}</b>${[b.o, ...b.ex].filter(Boolean).length ? `<br><small>${esc([b.o, ...b.ex].filter(Boolean).join(", "))}</small>` : ""}<br><small>Qty ${b.q}</small></span><span>${N(b.p * b.q)}<br><button data-rm="${k}">Remove</button></span></p>`).join("") +
        `<h2>${N(sum())}</h2><p class="sum">Delivery and payment come next.</p><button class="main wide" data-checkout>Checkout · ${N(sum())}</button>`,
    );
  }
  function checkout() {
    $("dlg").close();
    SC.checkout(bag.map((b) => ({ ...b })), () => {
      bag = [];
      count();
    });
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-style],[data-view],[data-cat],[data-close],[data-add],[data-rm],[data-checkout],#bagBtn");
    if (!t) return;
    const d = t.dataset;
    if (d.style) { l = +d.style; render(); }
    else if (d.view) view(d.view);
    else if (d.cat !== undefined) { cat = d.cat; render(); }
    else if ("close" in d) $("dlg").close();
    else if ("add" in d) add();
    else if (d.rm) { bag.splice(+d.rm, 1); count(); showBag(); }
    else if ("checkout" in d) checkout();
    else if (t.id === "bagBtn") showBag();
  });
  document.addEventListener("input", (e) => {
    if (e.target.closest("#cfg")) {
      e.target.classList.remove("bad");
      if ($("err")) $("err").textContent = "";
      price();
    }
  });
  document.addEventListener("change", (e) => { if (e.target.closest("#cfg")) price(); });
  $("q").oninput = $("sort").onchange = list;
  /* Hero slides itself every few seconds, like the original. */
  if (!matchMedia("(prefers-reduced-motion:reduce)").matches)
    setInterval(() => {
      const h = $("hero");
      if (!h || $("dlg").open || h.hidden || h.matches(":hover") || !h.children.length) return;
      hi = (hi + 1) % h.children.length;
      h.scrollTo({ left: h.children[hi].offsetLeft - h.children[0].offsetLeft, behavior: "smooth" });
    }, 4500);
  // Live preview in Customise: the dashboard sends the draft settings.
  addEventListener("message", (e) => {
    if (e.origin !== location.origin || !e.data || e.data.type !== "sc-look" || !e.data.look) return;
    look = e.data.look;
    l = STY[look.pstyle] || 1;
    render();
  });
  render();
})();
