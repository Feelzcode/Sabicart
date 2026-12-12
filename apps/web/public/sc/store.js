/* KobaCart storefront runtime: shared helpers and checkout for every template. */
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
  /**
   * The phone's Back button closes the top sheet (checkout, then the /w/ drawer) instead of
   * leaving the store. Each open sheet is one history entry on the same address.
   */
  const layers = [];
  let skipPop = 0;
  SC.layer = {
    open(name, onBack) {
      if (layers.some((l) => l.name === name)) return;
      try {
        history.pushState({ sc: name }, "");
        layers.push({ name, onBack });
      } catch (e) {}
    },
    close(name) {
      const i = layers.findIndex((l) => l.name === name);
      if (i < 0) return;
      const n = layers.length - i;
      layers.splice(i);
      skipPop++;
      history.go(-n);
    },
  };
  addEventListener("popstate", () => {
    if (skipPop) {
      skipPop--;
      return;
    }
    const top = layers.pop();
    if (top)
      try {
        top.onBack();
      } catch (e) {}
  });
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
      // On a /w/ product link the address stays the /w/ link until the buyer opens another product.
      if (SC.w && !id && /\/w\/[^/]+\/?$/.test(location.pathname)) return;
      const want = id ? SC.link(id) : SC.base || "/";
      if (location.pathname !== want) history.replaceState(history.state, "", want + location.hash);
    } catch (e) {}
  };

  /* ---------- Choices, extras and questions ---------- */
  // Same rules as the server: unit = product price + chosen options' extra cost + ticked extras.
  const stripPrices = (o) => String(o || "").replace(/(^|\s)\(?\s*\+\s*[^\d\s()/·,+]{1,4}\s?\d[\d,.]*\s*\)?/g, "$1");
  const optTokens = (o) => stripPrices(o).split(/\s*(?:\/|·|,)\s*/).map((t) => t.trim()).filter(Boolean);
  SC.choices = (p, o) => {
    const toks = optTokens(o).map((t) => t.toLowerCase());
    const out = [];
    for (const g of p.o || []) {
      const j = g.v.findIndex((v) => toks.includes(String(v).toLowerCase()));
      if (j >= 0) out.push({ t: g.t, v: g.v[j], a: g.a ? g.a[j] || 0 : 0 });
    }
    return out;
  };
  SC.unit = (p, o, ex) => {
    let u = p.p;
    for (const c of SC.choices(p, o)) u += c.a;
    for (const n of ex || []) {
      const x = (p.ex || []).find((e) => e[0] === n);
      if (x) u += x[1];
    }
    return u;
  };
  SC.today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  // Shows "+₦2,000" next to option choices that cost more, on templates that don't show it themselves.
  let cur = null;
  const tag = () => {
    const p = cur && SC.byId(cur);
    if (!p || !(p.o || []).some((g) => g.a)) return;
    const addOf = (txt) => {
      const parts = txt.split(/\s*\/\s*/);
      let sum = 0, hits = 0;
      for (const part of parts)
        for (const g of p.o) {
          const j = g.v.findIndex((v) => String(v).toLowerCase() === part.toLowerCase());
          if (j >= 0) {
            hits++;
            sum += g.a ? g.a[j] || 0 : 0;
            break;
          }
        }
      return hits === parts.length ? sum : 0;
    };
    for (const el of document.querySelectorAll("button,label,[role=radio],option")) {
      if (el.dataset.scp || el.closest("#scx")) continue;
      const txt = el.textContent.trim();
      if (!txt || txt.length > 60) continue;
      const add = addOf(txt);
      if (!add) continue;
      el.dataset.scp = "1";
      if (el.tagName === "OPTION") el.textContent = `${txt} (+${SC.N(add)})`;
      else el.insertAdjacentHTML("beforeend", `<small class="scp-add" style="display:block;font-size:.72em;font-weight:600;opacity:.75;line-height:1.2">+${SC.N(add)}</small>`);
    }
  };
  let tq = 0;
  const watch = () => {
    if (!document.body || watch.on) return;
    watch.on = true;
    new MutationObserver(() => {
      if (!tq) tq = requestAnimationFrame(() => ((tq = 0), tag()));
    }).observe(document.body, { childList: true, subtree: true });
  };
  const track0 = SC.track;
  SC.track = (id) => {
    cur = id || null;
    track0(id);
    if (cur) {
      watch();
      setTimeout(tag, 0);
    }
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
#scx label{display:block;font-weight:600;font-size:13.5px;margin:14px 0 6px;color:#374151;gap:0}
#scx .scx-ex{color:#14161A}#scx .scx-ql label{color:#14161A}
#scx input,#scx textarea,#scx select{color:#14161A}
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
#scx .scx-h4{font-size:16px;font-weight:700;margin:18px 0 10px}
#scx .scx-pos{display:grid;gap:10px}
#scx .scx-po{display:flex;gap:12px;text-align:left;width:100%;border:1.5px solid #E5E7EB;border-radius:16px;padding:14px;background:#fff;cursor:pointer;font:inherit;color:#14161A}
#scx .scx-po[aria-pressed=true]{border-color:#10B981;background:#F0FDF7;box-shadow:0 0 0 3px rgba(16,185,129,.12)}
#scx .scx-rd{flex:none;width:20px;height:20px;border-radius:50%;border:2px solid #CBD5E1;margin-top:2px;position:relative}
#scx .scx-po[aria-pressed=true] .scx-rd{border-color:#10B981}#scx .scx-po[aria-pressed=true] .scx-rd::after{content:"";position:absolute;inset:3px;border-radius:50%;background:#10B981}
#scx .scx-pb{display:grid;gap:6px}#scx .scx-pb b{font-size:15px}#scx .scx-pb small{color:#4B5563;font-size:13.5px;line-height:1.45}
#scx .scx-tag{display:inline-block;font-size:11px;font-weight:700;padding:2px 7px;border-radius:6px;background:#DCFCE7;color:#047857;margin-left:6px;vertical-align:1px}
#scx .scx-chs{display:flex;flex-wrap:wrap;gap:6px}
#scx .scx-dl{display:grid;gap:8px;margin-bottom:4px}#scx .scx-dl .scx-po{padding:12px}
#scx .scx-dp{margin-left:auto;flex:none;max-width:96px;text-align:right;font-weight:700;font-size:14px;line-height:1.3;padding-left:8px}
#scx .scx-dl .scx-pb{flex:1;min-width:0;gap:3px}#scx .scx-dl .scx-pb small{font-size:12.5px}
#scx .scx-dn{font-size:13px;color:#4B5563;background:#F8FAFC;border:1px solid #E5E7EB;border-radius:12px;padding:10px 12px;margin:10px 0 0;line-height:1.45}
#scx .scx-warn{display:block;margin-top:2px;font-size:12.5px;line-height:1.45;color:#92400E;background:#FFFBEB;border:1px solid #FDE68A;border-radius:10px;padding:8px 10px}
#scx .scx-ok2{display:inline-block;width:max-content;justify-self:start;font-size:12px;font-weight:700;color:#047857;background:#ECFDF5;border-radius:8px;padding:3px 8px}
#scx .scx-ch{display:inline-flex;align-items:center;height:22px;padding:0 8px;border:1px solid #E5E7EB;border-radius:6px;background:#fff;font-size:11.5px;font-weight:700;color:#334155}
#scx .scx-ch.ps{background:#F2F9FF;border-color:#CFE3F5;color:#011B33}
#scx .scx-spin{width:34px;height:34px;border-radius:50%;border:3px solid #E5E7EB;border-top-color:#10B981;margin:14px auto;animation:scs 1s linear infinite}@keyframes scs{to{transform:rotate(360deg)}}
#scx .scx-ok{text-align:center;padding:8px 0}#scx .scx-ok i{display:grid;place-items:center;width:60px;height:60px;margin:6px auto 12px;border-radius:50%;background:#10B981;color:#fff;font-style:normal;font-size:28px;font-weight:700;box-shadow:0 6px 18px rgba(16,185,129,.35)}
#scx .scx-ok i.scx-bad,#scx .scx-ok i.scx-wt{box-shadow:none}
#scx .scx-ok p{color:#4B5563;margin:6px 0}
#scx .scx-cf{padding:4px 0 12px;border-bottom:1px solid #EEF0F2}
#scx .scx-cf h5{margin:8px 0 6px;font-size:13px;font-weight:700;color:#4B5563}
#scx .scx-exl{display:grid;gap:6px}
#scx .scx-ex{display:flex;align-items:center;gap:10px;margin:0;border:1.5px solid #E5E7EB;border-radius:12px;padding:10px 12px;font-weight:500;font-size:14px;cursor:pointer}
#scx .scx-ex:has(input:checked){border-color:#10B981;background:#F0FDF7}
#scx .scx-ex input{appearance:auto;-webkit-appearance:checkbox;width:18px;height:18px;flex:none;accent-color:#10B981;margin:0;padding:0;border:0;background:none}
#scx .scx-ex span{flex:1}#scx .scx-ex b{white-space:nowrap}
#scx .scx-ql{display:flex;justify-content:space-between;gap:10px;margin:12px 0 4px}#scx .scx-ql span{font-weight:600;font-size:12.5px;color:#6B7280}
#scx .scx-ql.bad span{color:#B91C1C}
#scx .scx-qh{display:block;font-size:12.5px;color:#6B7280;margin:-2px 0 6px}
#scx .scx-q.bad{border-color:#DC2626;box-shadow:0 0 0 3px rgba(220,38,38,.12)}
#scx .scx-it small .scx-pa{white-space:nowrap}
#scx h3,#scx h4,#scx b,#scx button,#scx a,#scx p,#scx label,#scx small,#scx span{text-transform:none;letter-spacing:normal}
html.sc-sheet .sca{display:none!important}
#scx .scx-ok i.scx-bad{background:#FEE2E2;color:#B91C1C;font-style:normal}
#scx .scx-ok i.scx-wt{background:#FEF3C7;color:#92400E;font-style:normal}
#scx .scx-ob{text-align:left;background:#F0F7FF;border:1px solid #BFDBFE;border-radius:12px;padding:12px;margin:6px 0}
#scx .scx-ob[hidden]{display:none}#scx .scx-ob>b{display:block;margin-bottom:4px}#scx .scx-ob p{margin:0 0 8px;font-size:13.5px;color:#334155;line-height:1.45}
`;
  let root, items = [], done = null, closed = null, step = "form", form = {};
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
    root.addEventListener("input", (e) => {
      const d = e.target.dataset && e.target.dataset.cq;
      if (!d) return;
      const [k, j] = d.split(":").map(Number);
      if (!items[k]) return;
      items[k].a[j] = e.target.value;
      if (qerr && qerr.k === k && qerr.j === j) {
        const m = qMissing();
        if (!m || m.k !== k || m.j !== j) {
          qerr = null;
          e.target.classList.remove("bad");
          const l = root.querySelector(`#scql${k}_${j}`);
          if (l) {
            l.classList.remove("bad");
            const q = SC.byId(items[k].id).qs[j];
            l.querySelector("span").textContent = q[2] ? "Required" : "Optional";
          }
        }
      }
    });
    root.addEventListener("change", (e) => {
      if (e.target.dataset && "rcpt" in e.target.dataset && e.target.files[0]) {
        uploadReceipt(e.target.files[0]);
        return;
      }
      if (e.target.dataset && e.target.dataset.cex) {
        const [k, j] = e.target.dataset.cex.split(":").map(Number);
        const it = items[k], p = it && SC.byId(it.id), x = p && p.ex[j];
        if (!x) return;
        e.target.checked ? it.ex.add(x[0]) : it.ex.delete(x[0]);
        keep();
        reprice();
        const y = root.querySelector(".scx-pn").scrollTop;
        draw();
        root.querySelector(".scx-pn").scrollTop = y;
        return;
      }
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
  // Recalculates each line from the product: choices and extras, never the template's own number.
  const reprice = () => {
    for (const i of items) {
      const p = SC.byId(i.id);
      if (p) i.p = SC.unit(p, i.o, [...i.ex]);
    }
  };
  let qerr = null;
  const qMissing = () => {
    for (const [k, i] of items.entries()) {
      const p = SC.byId(i.id);
      for (const [j, q] of ((p && p.qs) || []).entries()) {
        const a = (i.a[j] || "").trim();
        if (q[2] && !a) return { k, j, msg: `Please add ${q[0].charAt(0).toLowerCase() + q[0].slice(1)}` };
        if (q[1] === "date" && a && a < SC.today()) return { k, j, msg: "Pick today or a later date" };
      }
    }
    return null;
  };
  const cfgHtml = (i, k) => {
    const p = SC.byId(i.id);
    if (!p || (!(p.ex || []).length && !(p.qs || []).length)) return "";
    const ex = (p.ex || []).length
      ? `<h5>Extras <span style="font-weight:500">(optional)</span></h5><div class="scx-exl">${p.ex.map((x, j) => `<label class="scx-ex"><input type="checkbox" data-cex="${k}:${j}" ${i.ex.has(x[0]) ? "checked" : ""}><span>${esc(x[0])}</span><b>+${SC.N(x[1])}</b></label>`).join("")}</div>`
      : "";
    const qs = (p.qs || [])
      .map((q, j) => {
        const bad = qerr && qerr.k === k && qerr.j === j;
        const id = `scq${k}_${j}`, hid = `scqh${k}_${j}`;
        const attrs = `id="${id}" class="scx-q ${bad ? "bad" : ""}" data-cq="${k}:${j}" aria-label="${esc(q[0])}" ${q[3] ? `aria-describedby="${hid}"` : ""} ${q[2] ? 'aria-required="true"' : ""}`;
        const ph = q[3] ? "Type your answer" : "Anything the seller should know";
        const input =
          q[1] === "long"
            ? `<textarea ${attrs} maxlength="500" rows="3" placeholder="${ph}">${esc(i.a[j] || "")}</textarea>`
            : q[1] === "date"
              ? `<input ${attrs} type="date" min="${SC.today()}" value="${esc(i.a[j] || "")}">`
              : `<input ${attrs} maxlength="120" placeholder="${ph}" value="${esc(i.a[j] || "")}">`;
        return `<div class="scx-ql ${bad ? "bad" : ""}" id="scql${k}_${j}"><label for="${id}" style="margin:0">${esc(q[0])}</label><span>${bad ? esc(qerr.msg) : q[2] ? "Required" : "Optional"}</span></div>${q[3] ? `<small class="scx-qh" id="${hid}">${esc(q[3])}</small>` : ""}${input}`;
      })
      .join("");
    return `<div class="scx-cf">${items.length > 1 ? `<h5 style="color:#14161A">For ${esc(i.n)}</h5>` : ""}${ex}${qs}</div>`;
  };
  const optText = (i) => {
    const p = SC.byId(i.id);
    if (!p) return i.o ? esc(i.o) : "";
    const ch = SC.choices(p, i.o);
    const parts = ch.length ? ch.map((c) => (c.a ? `${esc(c.v)} <span class="scx-pa">+${SC.N(c.a)}</span>` : esc(c.v))) : i.o ? [esc(i.o)] : [];
    for (const n of i.ex) parts.push(esc(n));
    return parts.join(", ");
  };
  const zone = () => zones()[+form.z || 0];
  const dm = (z) => (z ? (z.pickup ? "PICKUP" : z.m || "FIXED") : "FIXED");
  const rng = (z) => (z.lo && z.hi ? `${SC.N(z.lo)}–${SC.N(z.hi)}` : z.lo ? `from ${SC.N(z.lo)}` : z.hi ? `up to ${SC.N(z.hi)}` : "");
  const dLine = (z) => {
    const m = dm(z);
    if (m === "QUOTE")
      return `The seller sends your delivery fee after you order${rng(z) ? `, usually ${rng(z)}` : ""}. Pay it with a link, or cancel for a full refund.`;
    if (m === "RIDER") return `Pay the rider ${rng(z) || "directly"} when your order arrives${z.eta ? ` · ${z.eta}` : ""}.`;
    if (m === "PICKUP") return `Collect from ${z.addr || S.address || "the seller"}${z.eta ? ` · ${z.eta}` : ""}`;
    return [z.eta, (z.areas || []).join(", ")].filter(Boolean).join(" · ");
  };
  const fee = () => {
    const z = zone();
    if (!z || dm(z) !== "FIXED") return 0;
    if (S.freeMin != null && sub() >= S.freeMin) return 0;
    return z.fee;
  };
  const keep = () => {
    for (const k of ["z", "nm", "ph", "em", "ad", "nt"]) {
      const el = root.querySelector(`#sc${k}`);
      if (el) form[k] = el.value;
    }
  };
  // "Open in browser": for when a payment won't go through inside an app's built-in browser.
  const UA = navigator.userAgent || "";
  const isAndroid = /Android/i.test(UA);
  const inApp = /FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly|Bytedance|WhatsApp|Line\//i.test(UA);
  const resumeUrl = () =>
    placed && placed.token
      ? `${location.origin}${location.pathname}?paid=${encodeURIComponent(placed.reference)}&t=${placed.token}`
      : location.href.split("#")[0];
  const chromeUrl = (u) => `intent://${u.replace(/^https?:\/\//, "")}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(u)};end`;
  const obHtml = () =>
    `<div class="scx-ob" id="scob" hidden><b>Open this page in your browser</b><p>${
      isAndroid
        ? "Opens this page in Chrome."
        : "Tap ⋯ or the compass icon in this app, then Open in browser. Or copy the link and paste it into Safari or Chrome."
    }${placed ? ` Your order <b>${esc(placed.reference)}</b> stays saved.` : ""}</p>${isAndroid ? `<a class="scx-btn scx-pri" href="${esc(chromeUrl(resumeUrl()))}">Open in Chrome</a>` : ""}<button class="scx-btn scx-gh" data-copy="${esc(resumeUrl())}" data-copyl="Copy link">Copy link</button></div>`;
  const waLink = (text) => (S.wa ? `https://wa.me/${S.wa}?text=${encodeURIComponent(text)}` : null);
  let placed = null, receipt = null, busy = false, pick = null;
  const PAY = S.pay || { online: false, transfer: true, first: "TRANSFER" };
  const BADGES = { NG: ["Visa", "Mastercard", "Verve", "Instant bank transfer", "USSD"], GH: ["Visa", "Mastercard", "Mobile money"], KE: ["Visa", "Mastercard", "M-Pesa"], ZA: ["Visa", "Mastercard", "EFT"] };
  const country = { "en-NG": "NG", "en-GH": "GH", "en-KE": "KE", "en-ZA": "ZA" }[S.locale] || "NG";
  const payOpts = () => {
    const L = [];
    if (PAY.online) L.push("ONLINE");
    if (PAY.transfer) L.push("TRANSFER");
    return PAY.first === "TRANSFER" ? L.reverse() : L;
  };
  const payCard = (k) =>
    k === "ONLINE"
      ? `<button type="button" class="scx-po" data-pk="ONLINE" aria-pressed="${pick === "ONLINE"}"><span class="scx-rd"></span><span class="scx-pb"><b>Pay online${PAY.own ? "" : `<span class="scx-tag">Recommended</span>`}</b><small>Card, bank transfer or USSD${PAY.own ? " with Paystack" : " with KobaCart Pay"}. Choose how on the next screen.</small><span class="scx-ok2">${PAY.protect && !PAY.own ? "🛡 Protected by KobaCart" : "✓ Payment confirmed by KobaCart"}</span><span class="scx-chs"><span class="scx-ch ps">Paystack</span>${(BADGES[country] || BADGES.NG).map((x) => `<span class="scx-ch">${x}</span>`).join("")}</span></span></button>`
      : `<button type="button" class="scx-po" data-pk="TRANSFER" aria-pressed="${pick === "TRANSFER"}"><span class="scx-rd"></span><span class="scx-pb"><b>${S.bank ? `Transfer directly to ${esc(S.name)}` : "Order now, pay the seller"}</b><small>${S.bank ? "See the bank details after you place the order, then attach your receipt. The seller confirms it." : `${esc(S.name)} contacts you to confirm the order and how to pay.`}</small><span class="scx-warn">Not covered by KobaCart payment protection. KobaCart can’t check this ${S.bank ? "transfer" : "payment"} or refund it. ${esc(S.name)} confirms your payment and handles any refund.</span></span></button>`;
  const api = (path, body) =>
    fetch(`/api/store/${encodeURIComponent(S.slug)}/orders${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }).then(async (r) => {
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Something went wrong. Please try again.");
      return j;
    });

  function draw() {
    const z = zone();
    if (step === "form") {
      root.innerHTML = `<div class="scx-bg" data-x></div><div class="scx-pn"><button class="scx-x" data-x aria-label="Close">✕</button><h3>Checkout</h3>
${items.map((i, k) => `<div class="scx-it"><img src="${esc(i.img || SC.placeholder)}" alt=""><span><b>${esc(i.n)}</b><small>${optText(i) ? `${optText(i)} · ` : ""}Qty ${i.q}</small></span><b>${SC.N(i.p * i.q)}</b></div>${cfgHtml(i, k)}`).join("")}
<div class="scx-two"><div><label for="scnm">Full name</label><input id="scnm" autocomplete="name" value="${esc(form.nm)}"></div><div><label for="scph">Phone number</label><input id="scph" type="tel" inputmode="tel" autocomplete="tel" value="${esc(form.ph)}"></div></div>
<label for="scem">Email <span style="font-weight:400;color:#6B7280">for your receipt and delivery updates</span></label><input id="scem" type="email" inputmode="email" autocomplete="email" value="${esc(form.em)}">
${zones().length ? `<h4 class="scx-h4">Delivery or pickup</h4><div class="scx-dl" role="radiogroup">${zones().map((x, k) => `<button type="button" class="scx-po" data-dz="${k}" aria-pressed="${k === (+form.z || 0)}"><span class="scx-rd"></span><span class="scx-pb"><b>${esc(x.n)}</b>${dLine(x) ? `<small>${esc(dLine(x))}</small>` : ""}</span><span class="scx-dp">${dm(x) === "QUOTE" ? "Fee sent later" : dm(x) === "RIDER" ? "Pay rider" : dm(x) === "PICKUP" || (S.freeMin != null && sub() >= S.freeMin) || !x.fee ? "Free" : SC.N(x.fee)}</span></button>`).join("")}</div>` : ""}
${z && dm(z) !== "PICKUP" ? `<label for="scad">Delivery address</label><input id="scad" autocomplete="street-address" value="${esc(form.ad)}">` : z && dm(z) === "PICKUP" && (z.addr || S.address) ? `<p class="scx-nt" style="text-align:left">Pickup at ${esc(z.addr || S.address)}</p>` : ""}
<label for="scnt">Note for the seller (optional)</label><textarea id="scnt">${esc(form.nt)}</textarea>
<div class="scx-tot"><div><span>Subtotal</span><span>${SC.N(sub())}</span></div>${z ? `<div><span>${dm(z) === "PICKUP" ? "Pickup" : "Delivery"}</span><span>${dm(z) === "QUOTE" ? "Sent after you order" : dm(z) === "RIDER" ? "Paid to the rider" : fee() ? SC.N(fee()) : "Free"}</span></div>` : ""}<div class="scx-g"><span>${z && (dm(z) === "QUOTE" || dm(z) === "RIDER") ? "Pay now" : "Total"}</span><span>${SC.N(sub() + fee())}</span></div></div>
${z && dm(z) === "QUOTE" ? `<p class="scx-dn">Items only. ${esc(S.name)} sends the delivery fee after you order, and you pay it with a link. If you don’t want it at that price, cancel for a full refund.</p>` : z && dm(z) === "RIDER" ? `<p class="scx-dn">Plus ${rng(z) || "the rider’s fee"}, paid to the rider when your order arrives.</p>` : ""}
${payOpts().length > 1 ? `<h4 class="scx-h4">How would you like to pay?</h4><div class="scx-pos" role="radiogroup">${payOpts().map(payCard).join("")}</div>` : ""}
<div class="scx-err" id="scerr" role="alert"></div>
<button class="scx-btn scx-pri" data-next ${busy ? "disabled" : ""}>${busy ? (pick === "ONLINE" ? "Opening Paystack…" : "Placing your order…") : pick === "ONLINE" ? `Pay ${SC.N(sub() + fee())} now` : S.bank ? "Place order · Pay by transfer" : "Place order"}</button>
<p class="scx-nt">${pick === "ONLINE" ? "You'll pay on Paystack's secure page. Your order is confirmed as soon as the payment goes through." : S.bank ? "You'll see the seller's account details next." : "The seller confirms your order and how to pay."}</p></div>`;
    } else if (step === "bank") {
      const b = S.bank;
      root.innerHTML = `<div class="scx-bg" data-x></div><div class="scx-pn"><button class="scx-x" data-x aria-label="Close">✕</button><h3>Order ${esc(placed.reference)} is saved</h3>
<p style="margin:0 0 10px;color:#4B5563">Transfer <b style="color:#14161A">${SC.N(placed.total)}</b> to ${esc(S.name)}:</p>
<div class="scx-bank"><div><span>Bank</span><b>${esc(b.bankName)}</b></div><div><span>Account number</span><b>${esc(b.accountNumber)}<button class="scx-cp" data-copy="${esc(b.accountNumber)}">Copy</button></b></div><div><span>Account name</span><b>${esc(b.accountName)}</b></div><div><span>Amount</span><b>${SC.N(placed.total)}<button class="scx-cp" data-copy="${placed.total}">Copy</button></b></div><div><span>Transfer note</span><b>${esc(placed.reference)}<button class="scx-cp" data-copy="${esc(placed.reference)}">Copy</button></b></div></div>
<label class="scx-btn scx-gh" style="cursor:pointer">${receipt === "up" ? "Uploading receipt…" : receipt ? "✓ Receipt attached · Change" : "📎 Attach your transfer receipt"}<input type="file" accept="image/*" hidden data-rcpt></label>
<div class="scx-err" id="scerr" role="alert"></div>
<button class="scx-btn scx-pri" data-paid ${busy || receipt === "up" ? "disabled" : ""}>${busy ? "Sending…" : "I've paid"}</button>
<p class="scx-nt">The seller confirms your order once the money arrives. ${placed.emailed ? "We've emailed you these details." : "Keep your reference: " + esc(placed.reference) + "."}</p></div>`;
    } else if (step === "verifying") {
      root.innerHTML = `<div class="scx-bg"></div><div class="scx-pn"><div class="scx-ok"><div class="scx-spin"></div><h3>Confirming your payment…</h3><p>Checking with Paystack. This takes a few seconds.</p></div></div>`;
    } else if (step === "failed" || step === "cancelled" || step === "expired") {
      const wa = waLink(`Hello ${S.name}, my payment for order ${placed.reference} didn't go through.`);
      root.innerHTML = `<div class="scx-bg" data-x></div><div class="scx-pn"><button class="scx-x" data-x aria-label="Close">✕</button><div class="scx-ok"><i class="${step === "failed" ? "scx-bad" : "scx-wt"}">${step === "failed" ? "!" : "↩"}</i><h3>${step === "failed" ? "Payment didn't go through" : step === "cancelled" ? "Payment cancelled" : "This order has expired"}</h3><p>${
        step === "expired"
          ? `Order <b>${esc(placed.reference)}</b> wasn't paid in time, so the items went back on sale. No money was taken. You can place your order again.`
          : `${step === "failed" ? "Your bank or Paystack declined the payment." : "You left Paystack's page before paying."} No money was taken. Order <b>${esc(placed.reference)}</b> is saved, not paid.`
      }</p>
<div class="scx-err" id="scerr" role="alert"></div>
${step === "expired" ? `<button class="scx-btn scx-pri" data-x>Shop again</button>` : `<button class="scx-btn scx-pri" data-retry ${busy ? "disabled" : ""}>${busy ? "Opening Paystack…" : `Try again${placed.total ? ` · ${SC.N(placed.total)}` : ""}`}</button>${inApp || isAndroid || step === "failed" ? `<button class="scx-btn scx-gh" data-ob>${step === "failed" ? "Payment not working here? Open in browser" : "Open in browser instead"}</button>${obHtml()}` : ""}`}
${wa ? `<a class="scx-btn scx-gh" href="${esc(wa)}" target="_blank" rel="noopener">Chat with ${esc(S.name)} on WhatsApp</a>` : ""}</div></div>`;
    } else if (step === "pending") {
      root.innerHTML = `<div class="scx-bg" data-x></div><div class="scx-pn"><button class="scx-x" data-x aria-label="Close">✕</button><div class="scx-ok"><h3>We haven't received the payment yet</h3><p>Order <b>${esc(placed.reference)}</b>. If you paid by bank transfer through Paystack it can take a minute.</p><button class="scx-btn scx-pri" data-recheck>Check again</button><p class="scx-nt">Your items are held for 30 minutes. If the payment didn't go through, you can shop again and place a new order.</p></div></div>`;
    } else {
      const wa = waLink(`Hello ${S.name}, I just placed order ${placed ? placed.reference : ""}.${placed && placed.summary ? `\n\n${placed.summary}` : ""}`);
      root.innerHTML = `<div class="scx-bg" data-x></div><div class="scx-pn"><button class="scx-x" data-x aria-label="Close">✕</button><div class="scx-ok"><i><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5 10 17.5 19 7"/></svg></i><h3>${step === "online" ? "Payment received" : step === "paid" ? "Thank you!" : "Order placed"}</h3><p>Your order number is <b>${esc(placed.reference)}</b>.</p><p>${
        step === "online"
          ? `${esc(S.name)} has your paid order and will get it ready.${dm(zone()) === "QUOTE" ? " They’ll email you the delivery fee with a link to pay it." : ""}`
          : step === "paid"
          ? `${esc(S.name)} will confirm your order as soon as the money arrives.`
          : `${esc(S.name)} will contact you to confirm your order and how to pay.`
      }${placed.emailed ? " We've emailed you a copy." : ""}</p>${placed.track ? `<a class="scx-btn scx-pri" href="${esc(placed.track)}">Track my order</a>` : ""}${wa ? `<a class="scx-btn scx-gh" href="${esc(wa)}" target="_blank" rel="noopener">Chat with ${esc(S.name)} on WhatsApp</a>` : ""}<button class="scx-btn ${placed.track ? "scx-gh" : "scx-pri"}" data-x>Keep shopping</button></div></div>`;
    }
  }
  async function uploadReceipt(file) {
    receipt = "up";
    draw();
    try {
      const { ticket } = await api(`/${encodeURIComponent(placed.reference)}`, { token: placed.token, action: "ticket" });
      if (!ticket) throw new Error("Receipt uploads aren't available yet. Tap “I've paid” to let the seller know.");
      const fd = new FormData();
      for (const [k, v] of Object.entries(ticket.fields)) fd.append(k, v);
      fd.append("file", file);
      const r = await fetch(ticket.url, { method: "POST", body: fd });
      const j = await r.json();
      if (!r.ok || !j.secure_url) throw new Error("The receipt didn't upload. Please try again.");
      receipt = j.secure_url;
      draw();
    } catch (e) {
      receipt = null;
      draw();
      root.querySelector("#scerr").textContent = e.message;
    }
  }
  function onClick(e) {
    const t = e.target.closest("[data-x],[data-next],[data-copy],[data-paid],[data-pk],[data-recheck],[data-dz],[data-retry],[data-ob]");
    if (!t) return;
    const d = t.dataset;
    if ("x" in d) close();
    else if ("ob" in d) {
      const b = root.querySelector("#scob");
      if (b) {
        b.hidden = !b.hidden;
        if (!b.hidden) b.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }
    } else if ("retry" in d) {
      if (busy) return;
      busy = true;
      draw();
      showGo();
      api(`/${encodeURIComponent(placed.reference)}`, { token: placed.token, action: "retry", back: backPath() })
        .then((r) => {
          if (r.status === "paid") {
            hideGo();
            busy = false;
            if (r.track) placed.track = r.track;
            step = "online";
            draw();
            return;
          }
          rememberPaying();
          location.href = r.payUrl;
        })
        .catch((x) => {
          hideGo();
          busy = false;
          draw();
          root.querySelector("#scerr").textContent = x.message;
        });
    }
    else if (d.dz !== undefined) {
      keep();
      form.z = d.dz;
      draw();
    } else if (d.pk) {
      keep();
      pick = d.pk;
      draw();
    } else if ("recheck" in d) verify();
    else if ("copy" in d) {
      navigator.clipboard?.writeText(d.copy).then(() => {
        t.textContent = "Copied";
        setTimeout(() => (t.textContent = d.copyl || "Copy"), 1500);
      });
    } else if ("next" in d) {
      if (busy) return;
      keep();
      const miss = qMissing();
      if (miss) {
        qerr = miss;
        const y = root.querySelector(".scx-pn").scrollTop;
        draw();
        root.querySelector(".scx-pn").scrollTop = y;
        const f = root.querySelector(`#scq${miss.k}_${miss.j}`);
        if (f) {
          f.scrollIntoView({ block: "center", behavior: "smooth" });
          f.focus({ preventScroll: true });
        }
        root.querySelector("#scerr").textContent = `${miss.msg}${items.length > 1 ? ` for ${items[miss.k].n}` : ""}.`;
        return;
      }
      const z = zone();
      const phone = (form.ph || "").replace(/[^\d+]/g, "");
      const err = !form.nm?.trim()
        ? "Please add your name."
        : phone.length < 7
          ? "Please add a phone number the seller can reach."
          : !form.em?.trim()
            ? "Please add your email for your receipt."
            : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.em.trim())
              ? "That email doesn't look right."
            : z && dm(z) !== "PICKUP" && !form.ad?.trim()
              ? "Please add your delivery address."
              : "";
      if (err) {
        root.querySelector("#scerr").textContent = err;
        return;
      }
      busy = true;
      draw();
      if (pick === "ONLINE") showGo();
      api("", {
        items: items.map((i) => ({ id: i.id, q: i.q, o: i.o || "", ex: [...i.ex], a: i.a.map((x) => (x || "").trim()) })),
        zone: zones().length ? +form.z || 0 : null,
        name: form.nm.trim(),
        phone: form.ph.trim(),
        email: (form.em || "").trim(),
        address: (form.ad || "").trim(),
        note: (form.nt || "").trim(),
        pay: pick || undefined,
        base: SC.base,
        back: backPath(),
      })
        .then((r) => {
          placed = { ...r, emailed: true };
          if (r.payUrl) {
            rememberPaying();
            showGo();
            const f = done;
            done = null;
            try {
              f?.();
            } catch (x) {}
            location.href = r.payUrl;
            return;
          }
          hideGo();
          busy = false;
          step = r.method === "BANK_TRANSFER" && S.bank ? "bank" : "done";
          draw();
          const f = done;
          done = null;
          closed = null;
          try {
            f?.();
          } catch (x) {}
        })
        .catch((x) => {
          hideGo();
          busy = false;
          draw();
          root.querySelector("#scerr").textContent = x.message;
        });
    } else if ("paid" in d) {
      if (busy) return;
      busy = true;
      draw();
      api(`/${encodeURIComponent(placed.reference)}`, {
        token: placed.token,
        action: "paid",
        receiptUrl: receipt && receipt !== "up" ? receipt : null,
      })
        .then(() => {
          busy = false;
          step = "paid";
          draw();
        })
        .catch((x) => {
          hideGo();
          busy = false;
          draw();
          root.querySelector("#scerr").textContent = x.message;
        });
    }
  }
  function verify() {
    step = "verifying";
    draw();
    api(`/${encodeURIComponent(placed.reference)}`, { token: placed.token, action: "verify" })
      .then((r) => {
        if (r.track) placed.track = r.track;
        if (r.total) placed.total = r.total;
        if (r.status === "paid" || r.status === "expired") forgetPaying();
        step =
          r.status === "paid"
            ? "online"
            : r.status === "failed" || r.status === "cancelled" || r.status === "expired"
              ? r.status
              : "pending";
        draw();
      })
      .catch(() => {
        step = "pending";
        draw();
      });
  }
  // The /w/ product link brings the buyer back to the same drawer after Paystack.
  function backPath() {
    return SC.w && /\/w\/[^/]+\/?$/.test(location.pathname) ? location.pathname.replace(/\/$/, "") : SC.base;
  }
  function close(fromBack) {
    if (fromBack !== true) SC.layer.close("checkout");
    if (["online", "failed", "cancelled", "expired"].includes(step)) forgetPaying();
    root.classList.remove("on");
    const drawerOpen = document.querySelector("#scw.on");
    document.documentElement.style.overflow = drawerOpen ? "hidden" : "";
    if (!drawerOpen) document.documentElement.classList.remove("sc-sheet");
    const c = closed;
    closed = null;
    try {
      c?.();
    } catch (e) {}
  }

  /*
   * Full-screen loader while we prepare Paystack: visible wherever the buyer has scrolled.
   * Three styles; change LOADER to "lock" or "speed" to switch.
   */
  const LOADER = "bridge";
  const LK = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="#fff" fill-opacity=".15"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const CARD = (w) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5.5" width="19" height="13" rx="2.5"/><path d="M2.5 10h19M6 15h4"/></svg>`;
  const TK = '<span class="g-tick"><svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 6.5 5 9l4.5-5.5"/></svg></span>';
  const goCss = `#scgo{position:fixed;inset:0;z-index:2147483600;display:grid;place-items:center;padding:20px;font:14px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#fff;opacity:0;transition:opacity .2s}
#scgo.on{opacity:1}#scgo *{box-sizing:border-box;margin:0;text-transform:none;letter-spacing:normal;font-family:inherit}
#scgo .g-veil{position:absolute;inset:0;background:rgba(10,22,40,.6);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
#scgo .g-card{position:relative;width:min(340px,100%);padding:28px 20px 24px;background:rgba(9,17,26,.92);border:1px solid rgba(255,255,255,.1);border-radius:20px;box-shadow:0 20px 40px rgba(0,0,0,.45);text-align:center}
#scgo .g-anim{height:96px;display:grid;place-items:center;margin-bottom:16px}
#scgo h2{font-size:16px;font-weight:700;color:#fff}#scgo p{font-size:12.5px;color:#9ca3af;margin-top:5px}
#scgo .g-bridge{position:relative;width:100%;height:64px;display:flex;align-items:center;justify-content:space-between;padding:0 6px}
#scgo .g-node{width:54px;height:54px;border-radius:50%;display:grid;place-items:center;position:relative;z-index:1}
#scgo .g-n1{background:#10b981;box-shadow:0 0 22px rgba(16,185,129,.6)}#scgo .g-n2{background:#1769E8;box-shadow:0 0 22px rgba(23,105,232,.6)}
#scgo .g-line{position:absolute;left:44px;right:44px;top:50%;height:3px;margin-top:-1.5px;background:#10b981;border-radius:3px;box-shadow:0 0 12px #10b981;overflow:hidden}
#scgo .g-line:after{content:"";position:absolute;top:0;bottom:0;width:36%;background:linear-gradient(90deg,transparent,#d1fae5,transparent);animation:g-run 1.8s linear infinite}
#scgo .g-mid{position:absolute;left:50%;top:50%;width:30px;height:30px;margin:-15px;border-radius:50%;background:#09111A;border:2px solid #22D3EE;display:grid;place-items:center;z-index:2;animation:g-pulse 1.8s ease-in-out infinite}
@keyframes g-run{from{left:-40%}to{left:100%}}
@keyframes g-pulse{0%,100%{box-shadow:0 0 6px rgba(34,211,238,.5);transform:scale(1)}50%{box-shadow:0 0 20px rgba(34,211,238,.95);transform:scale(1.14)}}
#scgo .g-steps{list-style:none;padding:0;display:grid;gap:12px;text-align:left}
#scgo .g-steps li{display:flex;align-items:center;gap:12px;font-size:13px;color:#e5e7eb;animation:g-step 5s ease-in-out infinite}
#scgo .g-tick{width:22px;height:22px;border-radius:50%;border:2px solid #3b414d;display:grid;place-items:center;flex:none;animation:g-ring 5s ease-in-out infinite}
#scgo .g-tick path{stroke-dasharray:16;stroke-dashoffset:16;animation:g-draw 5s ease-in-out infinite both}
#scgo .g-steps li,#scgo .g-tick{animation-fill-mode:both}
#scgo .g-steps li:nth-child(2),#scgo .g-steps li:nth-child(2) .g-tick,#scgo .g-steps li:nth-child(2) path{animation-delay:1.2s}
#scgo .g-steps li:nth-child(3),#scgo .g-steps li:nth-child(3) .g-tick,#scgo .g-steps li:nth-child(3) path{animation-delay:2.4s}
@keyframes g-step{0%{opacity:.4}15%,80%{opacity:1}95%,100%{opacity:.4}}
@keyframes g-ring{0%{border-color:#3b414d;background:transparent}15%,80%{border-color:#10b981;background:#10b981;box-shadow:0 0 12px rgba(16,185,129,.55)}95%,100%{border-color:#3b414d;background:transparent;box-shadow:none}}
@keyframes g-draw{0%{stroke-dashoffset:16}15%,80%{stroke-dashoffset:0}95%,100%{stroke-dashoffset:16}}
#scgo .g-speed{position:relative;width:100%;height:60px}
#scgo .g-track{position:absolute;left:0;right:46px;top:34px;height:8px;border-radius:8px;background:#2b2f39;overflow:hidden}
#scgo .g-fill{height:100%;border-radius:8px;background:linear-gradient(90deg,#10b981,#22D3EE);transform-origin:left;animation:g-fill 2.4s ease-in-out infinite}
#scgo .g-bag{position:absolute;top:0;left:0;width:30px;height:30px;animation:g-go 2.4s ease-in-out infinite}
#scgo .g-badge{position:absolute;right:0;top:19px;width:38px;height:38px;border-radius:50%;background:#1769E8;display:grid;place-items:center;box-shadow:0 0 16px rgba(23,105,232,.6)}
@keyframes g-fill{0%{transform:scaleX(0)}85%,100%{transform:scaleX(1)}}
@keyframes g-go{0%{left:0}85%,100%{left:calc(100% - 56px)}}
@media(prefers-reduced-motion:reduce){#scgo *{animation-duration:12s!important}}`;
  function showGo() {
    if (document.getElementById("scgo")) return;
    if (!document.getElementById("scgo-css")) {
      const st = document.createElement("style");
      st.id = "scgo-css";
      st.textContent = goCss;
      document.head.appendChild(st);
    }
    const anim =
      LOADER === "lock"
        ? `<ul class="g-steps"><li>${TK}Checking items and choices</li><li>${TK}Locking delivery and total</li><li>${TK}Opening Paystack’s secure page</li></ul>`
        : LOADER === "speed"
          ? `<div class="g-speed"><div class="g-track"><div class="g-fill"></div></div><div class="g-bag"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14l-1 12H6zM9 8a3 3 0 0 1 6 0"/></svg></div><div class="g-badge">${CARD(20)}</div></div>`
          : `<div class="g-bridge"><div class="g-node g-n1">${LK}</div><div class="g-line"></div><div class="g-mid"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#22D3EE" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></div><div class="g-node g-n2">${CARD(24)}</div></div>`;
    const el = document.createElement("div");
    el.id = "scgo";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    el.innerHTML = `<div class="g-veil"></div><div class="g-card"><div class="g-anim" aria-hidden="true">${anim}</div><h2>Opening Paystack checkout…</h2><p>Your total is locked. This takes a few seconds.</p></div>`;
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add("on"));
  }
  function hideGo() {
    document.getElementById("scgo")?.remove();
  }
  /*
   * The order waiting on Paystack, kept for this tab. Paystack doesn't always send the buyer back
   * (a declined card stays on its page), so a buyer who uses Back, refreshes or reopens the tab
   * still sees what happened to their order instead of a checkout stuck on "Opening Paystack…".
   */
  function rememberPaying() {
    try {
      sessionStorage.setItem(
        "sc-paying",
        JSON.stringify({ r: placed.reference, t: placed.token, tot: placed.total, at: Date.now(), path: location.pathname }),
      );
    } catch (x) {}
  }
  function forgetPaying() {
    try {
      sessionStorage.removeItem("sc-paying");
    } catch (x) {}
  }
  function waiting() {
    try {
      const w = JSON.parse(sessionStorage.getItem("sc-paying") || "null");
      if (w && w.r && w.t && Date.now() - w.at < 2 * 3600e3 && w.path === location.pathname) return w;
    } catch (x) {}
    return null;
  }
  function showResult() {
    mount();
    root.classList.add("on");
    document.documentElement.style.overflow = "hidden";
    document.documentElement.classList.add("sc-sheet");
    SC.layer.open("checkout", () => close(true));
    busy = false;
    verify();
  }
  // Back from Paystack: confirm with the server (which asks Paystack) and show the result.
  try {
    const q = new URLSearchParams(location.search);
    const tok = q.get("t");
    const w = waiting();
    if (q.get("paid") && tok) {
      SC.returning = true;
      placed = { reference: q.get("paid"), token: tok, emailed: true, total: w && w.r === q.get("paid") ? w.tot : undefined };
      history.replaceState(history.state, "", location.pathname + location.hash);
      document.readyState === "loading" ? addEventListener("DOMContentLoaded", showResult) : setTimeout(showResult, 0);
    } else if (w) {
      // Came back without Paystack's redirect (Back button, refresh, reopened tab).
      SC.returning = true;
      placed = { reference: w.r, token: w.t, emailed: true, total: w.tot };
      document.readyState === "loading" ? addEventListener("DOMContentLoaded", showResult) : setTimeout(showResult, 0);
    }
  } catch (e) {}
  // Back button into a page the browser kept in memory: it would still say "Opening Paystack…".
  addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    hideGo();
    const w = waiting();
    if (!w) {
      if (busy && root) {
        busy = false;
        draw();
      }
      return;
    }
    placed = { reference: w.r, token: w.t, emailed: true, total: w.tot };
    showResult();
  });
  /** items: [{id, n, p, q, o, img}]; onDone clears the template's bag; onClose runs if the buyer backs out. */
  SC.checkout = (list, onDone, onClose) => {
    mount();
    items = list.filter((i) => i && i.q > 0).map((i) => ({ ...i, o: stripPrices(i.o).trim(), ex: new Set(i.ex || []), a: (i.a || []).slice() }));
    if (!items.length) return;
    qerr = null;
    reprice();
    done = onDone || null;
    closed = onClose || null;
    step = "form";
    placed = null;
    receipt = null;
    busy = false;
    pick = payOpts()[0] || null;
    root.classList.add("on");
    document.documentElement.style.overflow = "hidden";
    document.documentElement.classList.add("sc-sheet");
    SC.layer.open("checkout", () => (busy ? SC.layer.open("checkout", () => {}) : close(true)));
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
      ? `<p>${S.zones.map((z) => `${esc(z.n)}: ${z.pickup ? "Free pickup" : z.m === "QUOTE" ? "fee confirmed after you order" : z.m === "RIDER" ? `pay the rider${z.lo && z.hi ? ` ${SC.N(z.lo)}–${SC.N(z.hi)}` : ""}` : !z.fee ? "Free" : SC.N(z.fee)}`).join(" · ")}</p>`
      : "<p>The seller confirms delivery after you order.</p>") +
    (S.freeMin != null ? `<p>Free delivery on orders over ${SC.N(S.freeMin)}.</p>` : "");
  SC.returnsHtml = () => `<p>${esc(S.returns || "Ask the seller about returns before you order.")}</p>`;
  /** Short label of the product's option row (single-row templates). */
  SC.optLabel = (p) => (p && p.ot) || "Size";
})();

/* ---------- /w/ quick-buy drawer: a product link opened from WhatsApp, Instagram, TikTok or Facebook ---------- */
(() => {
  const SC = window.SC;
  if (!SC || !SC.w) return;
  const S = SC.store;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const p = SC.byId(SC.w);
  if (!p) return;
  const css = `#scw{position:fixed;inset:0;z-index:2147482990;pointer-events:none;font:15px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#14161A}
#scw *{box-sizing:border-box}
html.sc-sheet .sca{display:none!important}
#scw h2,#scw b,#scw button,#scw a,#scw p,#scw small,#scw span{text-transform:none;letter-spacing:normal;font-family:inherit}
#scw .scw-bg{position:absolute;inset:0;background:rgba(15,23,42,.5);opacity:0;transition:opacity .25s}
#scw.on .scw-bg{opacity:1;pointer-events:auto}
#scw .scw-pn{position:absolute;left:0;right:0;bottom:0;max-height:92dvh;max-height:92vh;background:#fff;border-radius:20px 20px 0 0;display:flex;flex-direction:column;transform:translateY(105%);transition:transform .32s cubic-bezier(.22,1,.36,1);box-shadow:0 -10px 34px rgba(0,0,0,.25);pointer-events:auto}
#scw.on .scw-pn{transform:none}
@media(min-width:760px){#scw .scw-pn{left:50%;right:auto;bottom:50%;width:min(520px,94vw);max-height:88vh;border-radius:18px;transform:translate(-50%,58%) scale(.97);opacity:0;transition:transform .28s cubic-bezier(.22,1,.36,1),opacity .2s}#scw.on .scw-pn{transform:translate(-50%,50%);opacity:1}#scw .scw-grab{display:none}}
#scw .scw-grab{width:40px;height:4px;border-radius:2px;background:#D1D5DB;margin:8px auto 2px;flex:none}
#scw .scw-hd{display:flex;align-items:center;gap:10px;padding:6px 16px 10px;border-bottom:1px solid #F1F2F4;flex:none}
#scw .scw-hd span{flex:1;min-width:0}#scw .scw-hd b{display:block;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#scw .scw-hd small{color:#047857;font-size:12px;font-weight:600}
#scw .scw-x{width:34px;height:34px;border-radius:50%;border:0;background:#F3F4F6;font-size:15px;font-weight:700;color:#374151;cursor:pointer;flex:none}
#scw .scw-body{overflow-y:auto;padding:14px 16px 6px;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}
#scw .scw-pics{display:flex;gap:8px;overflow-x:auto;scroll-snap-type:x mandatory;margin:0 -16px 12px;padding:0 16px;scrollbar-width:none}
#scw .scw-pics::-webkit-scrollbar{display:none}
#scw .scw-pics img{flex:none;width:78%;max-width:340px;aspect-ratio:4/5;object-fit:cover;border-radius:14px;background:#ECEAE6;scroll-snap-align:start}
#scw .scw-pics img:only-child{width:100%;max-width:none;aspect-ratio:4/3}
#scw h2{margin:0;font-size:19px;line-height:1.25}
#scw .scw-pr{display:flex;align-items:baseline;gap:8px;margin:4px 0 6px;font-size:18px;font-weight:800;color:#047857}
#scw .scw-pr s{font-size:14px;font-weight:500;color:#9CA3AF}
#scw .scw-sum{margin:0 0 10px;color:#4B5563;font-size:14px}
#scw .scw-lb{display:flex;justify-content:space-between;gap:10px;margin:12px 0 6px;font-size:13.5px}#scw .scw-lb span{color:#6B7280}#scw .scw-lb.bad span{color:#B91C1C;font-weight:600}
#scw .scw-ch{display:flex;flex-wrap:wrap;gap:8px}
#scw .scw-ch button{min-height:42px;padding:6px 14px;border:1.5px solid #E5E7EB;border-radius:10px;background:#fff;font:600 14px/1.2 inherit;color:#14161A;cursor:pointer}
#scw .scw-ch button small{display:block;font-size:11.5px;font-weight:600;color:#6B7280}
#scw .scw-ch button[aria-pressed=true]{border-color:#10B981;background:#F0FDF7}
#scw .scw-ch.bad button{border-color:#FCA5A5}
#scw .scw-qty{display:inline-flex;align-items:center;border:1.5px solid #E5E7EB;border-radius:10px}
#scw .scw-qty button{width:42px;height:40px;border:0;background:none;font-size:18px;cursor:pointer;color:#14161A}#scw .scw-qty span{min-width:30px;text-align:center;font-weight:700}
#scw .scw-more{display:inline-block;margin:14px 0 4px;color:#1769E8;font-weight:600;font-size:14px;text-decoration:none}
#scw .scw-ft{padding:10px 16px calc(12px + env(safe-area-inset-bottom));border-top:1px solid #F1F2F4;flex:none}
#scw .scw-err{color:#B91C1C;font-size:13px;min-height:0}#scw .scw-err:not(:empty){margin-bottom:6px}
#scw .scw-pri{width:100%;height:50px;border:0;border-radius:12px;background:#10B981;color:#fff;font:700 16px/1 inherit;cursor:pointer}
#scw .scw-pri:disabled{background:#9CA3AF;cursor:default}
#scw .scw-ft small{display:block;text-align:center;color:#6B7280;font-size:12px;margin-top:6px}
#scw .scw-pill{position:absolute;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));transform:translate(-50%,120px);transition:transform .3s cubic-bezier(.22,1,.36,1);border:0;border-radius:999px;background:#10B981;color:#fff;font:700 14.5px/1 inherit;padding:14px 20px;box-shadow:0 10px 28px rgba(0,0,0,.25);cursor:pointer;pointer-events:auto;max-width:90vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#scw.shut .scw-pill{transform:translate(-50%,0)}
@media(prefers-reduced-motion:reduce){#scw .scw-pn,#scw .scw-bg,#scw .scw-pill{transition:none}}`;
  const st = document.createElement("style");
  st.textContent = css;
  let root;
  const pick = {};
  let q = 1, err = false;
  const groups = p.o || [];
  const opt = () => groups.map((g) => pick[g.t]).filter(Boolean).join(" / ");
  const unit = () => SC.unit(p, opt(), []);
  const soldOut = p.stock !== null && p.stock <= 0;
  const maxQ = p.stock === null ? 20 : Math.max(1, Math.min(20, p.stock));
  const draw = () => {
    const pics = p.img.slice(0, 5);
    const missing = groups.find((g) => !pick[g.t]);
    root.querySelector(".scw-pn").innerHTML = `<div class="scw-grab"></div>
<div class="scw-hd"><span><b>${esc(S.name)}</b><small>🔒 Secure checkout</small></span><button class="scw-x" data-wx aria-label="Close">✕</button></div>
<div class="scw-body">${!p.img.length ? "" : `<div class="scw-pics">${pics.map((u, i) => `<img src="${esc(i ? SC.img(u, 720) : SC.img(u, 720))}" alt="${i ? "" : esc(p.n)}" ${i ? 'loading="lazy"' : 'fetchpriority="high"'} decoding="async">`).join("")}</div>`}
<h2>${esc(p.n)}</h2><div class="scw-pr">${SC.N(unit())}${p.was && p.was > p.p ? `<s>${SC.N(p.was)}</s>` : ""}</div>${p.sum ? `<p class="scw-sum">${esc(p.sum)}</p>` : ""}
${groups.map((g) => `<div class="scw-lb ${err && !pick[g.t] ? "bad" : ""}"><b>${esc(g.t)}</b><span>${err && !pick[g.t] ? `Please choose ${esc(g.t.toLowerCase())}` : pick[g.t] ? esc(pick[g.t]) : "Choose one"}</span></div><div class="scw-ch ${err && !pick[g.t] ? "bad" : ""}" role="group" aria-label="${esc(g.t)}">${g.v.map((v, j) => `<button type="button" data-wg="${esc(g.t)}" data-wv="${esc(v)}" aria-pressed="${pick[g.t] === v}">${esc(v)}${g.a && g.a[j] ? `<small>+${SC.N(g.a[j])}</small>` : ""}</button>`).join("")}</div>`).join("")}
${soldOut ? "" : `<div class="scw-lb"><b>Quantity</b></div><div class="scw-qty"><button type="button" data-wq="-1" aria-label="Less">−</button><span>${q}</span><button type="button" data-wq="1" aria-label="More">+</button></div>`}
<div><a class="scw-more" href="${esc(SC.link(p.id))}">View full details →</a></div></div>
<div class="scw-ft"><div class="scw-err" role="alert">${err && missing ? `Please choose ${esc(missing.t.toLowerCase())}.` : ""}</div><button class="scw-pri" data-wgo ${soldOut ? "disabled" : ""}>${soldOut ? "Sold out" : `Checkout · ${SC.N(unit() * q)}`}</button><small>${soldOut ? `Message ${esc(S.name)} to ask when it’s back.` : (p.ex || []).length || (p.qs || []).length ? "Extras, questions and delivery come next" : "Delivery and payment come next"}</small></div>`;
  };
  const show = () => {
    root.classList.add("on");
    root.classList.remove("shut");
    document.documentElement.style.overflow = "hidden";
    document.documentElement.classList.add("sc-sheet");
    SC.layer.open("drawer", () => hide(true));
    SC.track(p.id === SC.w ? null : p.id);
  };
  const hide = (fromBack) => {
    if (fromBack !== true) SC.layer.close("drawer");
    root.classList.remove("on");
    root.classList.add("shut");
    document.documentElement.style.overflow = "";
    if (!document.querySelector("#scx.on")) document.documentElement.classList.remove("sc-sheet");
  };
  const start = () => {
    document.head.appendChild(st);
    root = document.createElement("div");
    root.id = "scw";
    root.innerHTML = `<div class="scw-bg" data-wx></div><div class="scw-pn" role="dialog" aria-modal="true" aria-label="${esc(p.n)}"></div><button class="scw-pill" data-wopen>View ${esc(p.n)}</button>`;
    document.body.appendChild(root);
    draw();
    root.addEventListener("click", (e) => {
      const t = e.target.closest("[data-wx],[data-wg],[data-wq],[data-wgo],[data-wopen]");
      if (!t) return;
      const d = t.dataset;
      if ("wx" in d) hide();
      else if ("wopen" in d) show();
      else if (d.wg) {
        pick[d.wg] = d.wv;
        const y = root.querySelector(".scw-body").scrollTop;
        draw();
        root.querySelector(".scw-body").scrollTop = y;
      } else if (d.wq) {
        q = Math.max(1, Math.min(maxQ, q + +d.wq));
        draw();
      } else if ("wgo" in d) {
        if (groups.some((g) => !pick[g.t])) {
          err = true;
          draw();
          root.querySelector(".scw-ch.bad")?.scrollIntoView({ block: "center", behavior: "smooth" });
          return;
        }
        err = false;
        SC.checkout([{ id: p.id, n: p.n, p: unit(), q, o: opt(), img: p.img[0] ? SC.img(p.img[0], 240) : "" }], () => {
          q = 1;
        });
      }
    });
    // Swipe the handle down to close.
    let y0 = null;
    root.addEventListener("touchstart", (e) => {
      if (e.target.closest(".scw-grab,.scw-hd") && !e.target.closest("button")) y0 = e.touches[0].clientY;
    }, { passive: true });
    root.addEventListener("touchend", (e) => {
      if (y0 !== null && e.changedTouches[0].clientY - y0 > 90) hide();
      y0 = null;
    }, { passive: true });
    // Back from Paystack: the checkout shows the result; the drawer waits behind it, closed.
    if (SC.returning) root.classList.add("shut");
    else requestAnimationFrame(() => requestAnimationFrame(show));
  };
  document.readyState === "loading" ? addEventListener("DOMContentLoaded", start) : start();
})();
