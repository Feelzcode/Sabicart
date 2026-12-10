/* SabiCart: applies a store's "Customise store" settings to its template.
   Loaded only for stores that saved settings, and inside the dashboard preview.
   Everything it changes can be undone, so the preview can re-apply on every edit. */
(() => {
  const SC = window.SC || {};
  let L = SC.look || {};
  const tc = SC.tc;
  if (!tc) return;
  const d = document, w = window, root = d.documentElement;
  let undo = [], mo = null, tm = 0;
  const hexRgb = (h) => [0, 2, 4].map((i) => parseInt(h.replace("#", "").substr(i, 2), 16));
  const rgbHex = (c) => "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  const lumi = (h) => { const c = hexRgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const contrast = (a, b) => { const x = lumi(a), y = lumi(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const fit = (hx) => { let k = 0; const need = tc.dark ? 4.5 : 3; while (contrast(hx, tc.bg) < need && k < 40) { const c = hexRgb(hx); hx = rgbHex(tc.dark ? c.map((v) => v + (255 - v) * 0.12) : c.map((v) => v * 0.9)); k++; } return hx; };
  const onAcc = (hx) => (contrast(hx, "#FFFFFF") >= contrast(hx, "#111111") ? "#FFFFFF" : "#111111");
  const btnPair = (hx) => { let b = hx, k = 0; while (contrast(b, "#FFFFFF") < 4.5 && k < 5) { b = rgbHex(hexRgb(b).map((v) => v * 0.9)); k++; } return contrast(b, "#FFFFFF") >= 4.5 ? [b, "#FFFFFF"] : [hx, "#111111"]; };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const GF = { Fraunces: "Fraunces:wght@500;600;700", Archivo: "Archivo:wght@700;800", Jost: "Jost:wght@400;500;600", "Cormorant Garamond": "Cormorant+Garamond:wght@500;600", "Space Grotesk": "Space+Grotesk:wght@500;600;700", "Plus Jakarta Sans": "Plus+Jakarta+Sans:wght@600;700;800", Inter: "Inter:wght@500;600;700" };
  const store = SC.store || {};

  function apply() {
    if (mo) mo.disconnect();
    undo.reverse().forEach((f) => { try { f(); } catch (e) {} });
    undo = [];
    d.querySelectorAll("[data-cz]").forEach((e) => e.remove());
    const set = (o, k, v) => { const old = o[k]; if (old === v) return; undo.push(() => { o[k] = old; }); o[k] = v; };
    const css = (e, k, v) => { const old = e.style.getPropertyValue(k), pr = e.style.getPropertyPriority(k); undo.push(() => e.style.setProperty(k, old, pr)); e.style.setProperty(k, v, "important"); };
    const leaves = (e) => { const a = [], t = d.createTreeWalker(e, 4); let n; while ((n = t.nextNode())) if (n.nodeValue.trim()) a.push(n); return a; };
    const A = L.acc ? fit(L.acc) : null;

    if (!root.__o) { root.__o = {}; tc.acc.forEach((v) => (root.__o[v] = w.getComputedStyle(root).getPropertyValue(v).trim())); }
    const pows = [...d.querySelectorAll("a.pow, a.scpow, a.pow *, a.scpow *")];
    pows.forEach((e) => { if (!e.__c) { const c = w.getComputedStyle(e); e.__c = [c.backgroundColor, c.color, c.borderTopColor, c.borderRadius]; } });
    if (A) tc.acc.forEach((v) => css(root, v, A));

    // font
    const f = tc.fonts.find((x) => x[0] === L.font);
    if (f && f[0] !== "own") {
      const l = d.createElement("link"); l.rel = "stylesheet"; l.dataset.cz = 1; l.href = "https://fonts.googleapis.com/css2?family=" + GF[f[2]] + "&display=swap"; d.head.append(l);
      const s = d.createElement("style"); s.dataset.cz = 1; s.textContent = `h1,h2,h3,.logo,.brand,.brand b{font-family:"${f[2]}",Georgia,sans-serif!important}`; d.head.append(s);
    }

    // draft name, tagline and logo (dashboard preview only; saved ones are already in the page)
    const logo = d.querySelector("header .logo,header .brand,.logo,.brand");
    if (L.name && L.name !== store.name) {
      const was = store.name.toLowerCase(), tw = d.createTreeWalker(d.body, 4); let n;
      while ((n = tw.nextNode())) { const v = n.nodeValue, i = v.toLowerCase().indexOf(was); if (i >= 0) { const up = v.slice(i, i + was.length) === v.slice(i, i + was.length).toUpperCase(); set(n, "nodeValue", v.slice(0, i) + (up ? L.name.toUpperCase() : L.name) + v.slice(i + was.length)); } }
    }
    if (L.tag && store.desc && L.tag !== store.desc) {
      const tw = d.createTreeWalker(d.body, 4); let n;
      while ((n = tw.nextNode())) if (n.nodeValue.trim() === store.desc.trim()) set(n, "nodeValue", L.tag);
    }
    if (logo && L.logo && !logo.querySelector("img")) {
      const im = d.createElement("img"); im.dataset.cz = 1; im.src = L.logo; im.alt = "";
      im.style.cssText = "height:30px;width:30px;border-radius:50%;object-fit:cover;vertical-align:middle;margin-right:8px;display:inline-block;flex:none";
      const mono = logo.querySelector(".mono,i"); if (mono) css(mono, "display", "none"); logo.prepend(im);
    }
    if (logo) { css(logo, "white-space", "nowrap"); const lw = logo.getBoundingClientRect().width, max = w.innerWidth * (w.innerWidth < 700 ? 0.5 : 0.3); if (lw > max) { const fs = parseFloat(w.getComputedStyle(logo).fontSize); css(logo, "font-size", Math.max(fs * 0.62, (fs * max) / lw) + "px"); } }

    // banner text
    const h1 = d.querySelector("h1"), hero = h1 && (h1.closest("section,.hero,.hcard,.prof,.ban") || h1.parentElement);
    const H = L.hero || {};
    if (tc.tag && L.tag) d.querySelectorAll(tc.tag).forEach((x) => set(x, "textContent", L.tag));
    if (hero) {
      if (tc.head && H.h) set(h1, "textContent", H.h);
      const p = hero.querySelector("p"); if (tc.sub && p && L.tag) set(p, "textContent", L.tag);
      const b = tc.head && hero.querySelector("button,a.btn,a.cta"); if (b && H.cta) set(b, "textContent", H.cta);
    }
    // banner photo and focus
    if (tc.shape && (H.img || H.fx != null)) {
      let best = null, ba = 0;
      d.querySelectorAll("img").forEach((e) => { const r = e.getBoundingClientRect(); if (r.top > 900 || e.closest(".card,.post,.pc,.av,[data-cz]")) return; const a = r.width * r.height; if (a > ba) { ba = a; best = e; } });
      if (best) { if (H.img) { set(best, "srcset", ""); set(best, "src", H.img); } css(best, "object-fit", "cover"); css(best, "object-position", `${H.fx ?? 50}% ${H.fy ?? 30}%`); }
    }
    // banner styles
    const HS = tc.hero && L.bstyle && L.bstyle !== "own" ? tc.hero : null, Hx = HS && d.querySelector(HS.h), Mx = Hx && Hx.querySelector(HS.m), Tx = Hx && (HS.t ? Hx.querySelector(HS.t) : h1 && h1.parentElement);
    let ovFix = null;
    if (Hx && Mx && Tx) {
      const side = (H.fx ?? 50) < 45 ? "r" : "l", cl = ["czh", "czh-" + L.bstyle, "czs-" + side];
      Hx.classList.add(...cl); undo.push(() => Hx.classList.remove(...cl)); Mx.classList.add("czm"); undo.push(() => Mx.classList.remove("czm")); Tx.classList.add("czt"); undo.push(() => Tx.classList.remove("czt"));
      [...Hx.children].filter((c) => c !== Mx && c !== Tx && !c.contains(Mx) && !c.contains(Tx)).forEach((c) => css(c, "display", "none"));
      const sc = d.createElement("i"); sc.dataset.cz = 1; sc.className = "czscr"; Hx.append(sc);
      const B = tc.bg, dir = side === "r" ? "270deg" : "90deg", st = d.createElement("style"); st.dataset.cz = 1;
      st.textContent = `.czh{position:relative!important;display:flex!important;align-items:center!important;justify-content:flex-start!important;min-height:600px!important;overflow:hidden!important;padding:0!important;gap:0!important}.czh.czs-r{justify-content:flex-end!important}
.czh .czm{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;margin:0!important;border-radius:0!important;z-index:0!important;transform:none!important;aspect-ratio:auto!important}
.czh .czm img,.czh img.czm{width:100%!important;height:100%!important;object-fit:cover!important;border-radius:0!important;transform:none!important}
.czh .czt{height:auto!important;min-height:0!important;align-self:center!important;position:relative!important;z-index:2!important;max-width:min(540px,46%)!important;width:auto!important;padding:56px!important;margin:0!important;flex:none!important}
.czscr{position:absolute;inset:0;z-index:1;pointer-events:none}
.czh-overlay .czscr{background:linear-gradient(${dir},rgba(0,0,0,.66),rgba(0,0,0,.42) 45%,rgba(0,0,0,.08) 80%)}
.czh-overlay .czt,.czh-fade .czt{background:none!important;box-shadow:none!important;border:0!important;border-radius:0!important}
.czh-fade .czscr{background:linear-gradient(${dir},${B} 0,${B} 34%,color-mix(in srgb,${B} 55%,transparent) 52%,transparent 74%)}
.czh-panel .czt h1{font-size:clamp(30px,3.4vw,54px)!important;line-height:1.04!important}.czh-panel .czt{background:color-mix(in srgb,${B} 88%,transparent)!important;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);border-radius:18px!important;padding:34px 36px!important;margin:0 48px!important;max-width:min(470px,42%)!important;box-shadow:0 12px 40px rgba(0,0,0,.16)}
@media(max-width:700px){.czh{min-height:580px!important;align-items:flex-end!important}.czh.czs-r{justify-content:flex-start!important}.czh .czt{max-width:none!important;width:100%!important;padding:26px 20px 30px!important}
 .czh-overlay .czscr{background:linear-gradient(0deg,rgba(0,0,0,.74),rgba(0,0,0,.35) 50%,rgba(0,0,0,.05) 80%)}
 .czh-fade .czscr{background:linear-gradient(0deg,${B} 0,${B} 42%,color-mix(in srgb,${B} 50%,transparent) 58%,transparent 80%)}
 .czh-panel{display:flex!important;flex-direction:column!important;align-items:stretch!important;min-height:0!important}.czh-panel .czm{order:0}.czh-panel .czt{order:1}.czh-panel .czt h1{font-size:clamp(28px,8vw,40px)!important}.czh-panel .czm{position:relative!important;inset:auto!important;height:auto!important;aspect-ratio:4/5!important}.czh-panel .czm img{height:100%!important}.czh-panel img.czm{aspect-ratio:4/5!important;height:auto!important}
 .czh-panel .czt{margin:-64px 14px 0!important;width:auto!important;padding:22px 20px!important}.czh-panel .czscr{display:none}}`;
      d.head.append(st);
      [...Mx.children].filter((c) => !c.querySelector("img") && c.tagName !== "IMG").forEach((c) => css(c, "display", "none"));
      if (L.bstyle === "overlay") {
        Tx.querySelectorAll("button,a").forEach((b) => { const bg = w.getComputedStyle(b).backgroundColor.match(/[\d.]+/g); if (bg && bg[3] !== undefined && +bg[3] < 0.3) { css(b, "background", "#FFFFFF"); css(b, "color", "#111111"); css(b, "border-color", "#FFFFFF"); } });
        ovFix = () => {
          const wk = (e) => [...e.children].forEach((c) => {
            if (c.dataset.cz || c.matches("button,a")) return;
            const bg = w.getComputedStyle(c).backgroundColor.match(/[\d.]+/g);
            if (bg && bg[3] !== undefined && +bg[3] > 0.02 && +bg[3] < 0.9) { css(c, "background", "rgba(0,0,0,.42)"); css(c, "color", "#FFFFFF"); css(c, "border-color", "rgba(255,255,255,.25)"); wk(c); return; }
            if (bg && (bg[3] === undefined || +bg[3] >= 0.9)) { const k = onAcc(rgbHex(bg.slice(0, 3).map(Number))); css(c, "color", k); c.querySelectorAll("*").forEach((z) => css(z, "color", k)); return; }
            css(c, "color", "#FFFFFF"); wk(c);
          });
          css(Tx, "color", "#FFFFFF"); wk(Tx);
        };
      }
    }

    // announcement
    const AN = L.ann, bar = tc.ann && d.querySelector(tc.ann);
    if (AN) {
      const pair = btnPair(A || tc.own);
      if (bar) {
        if (!AN.on || !AN.t) css(bar, "display", "none");
        else { leaves(bar).forEach((x) => set(x, "nodeValue", tc.ann === ".tick" ? " " + AN.t.toUpperCase() + "   ·   " : AN.t)); if (tc.ann === ".ann" && A) { css(bar, "background", pair[0]); css(bar, "color", pair[1]); bar.querySelectorAll("*").forEach((c) => css(c, "color", pair[1])); } }
      } else if (AN.on && AN.t) {
        const a = d.createElement("div"); a.dataset.cz = 1; a.textContent = AN.t;
        a.style.cssText = `background:${pair[0]};color:${pair[1]};text-align:center;font:600 12.5px/1.35 system-ui,sans-serif;padding:8px 12px;position:relative;z-index:80`;
        d.body.prepend(a);
      }
    }

    // trust: only real details from the store
    if (L.trust) {
      const pay = store.pay || {};
      const facts = {
        del: store.delivery ? [store.delivery.replace(/^Delivery to /, "Delivery: "), ""] : null,
        pick: store.pickup ? ["Pickup", "available"] : null,
        ret: store.returns ? [store.returns, ""] : null,
        war: L.warT ? [L.warT, ""] : null,
        pay: pay.online || pay.transfer ? [pay.online ? "Pay by card or transfer" : "Pay by bank transfer", ""] : null,
      };
      const items = ["del", "pick", "ret", "war", "pay"].filter((k) => L.trust[k] && facts[k]).map((k) => facts[k]);
      const row = tc.trust && d.querySelector(tc.trust);
      if (row) {
        if (!row.__t) row.__t = row.children[0] && row.children[0].cloneNode(true);
        if (!items.length) css(row, "display", "none");
        else if (!row.__t) set(row, "textContent", items.map((it) => (it[0] + " " + it[1]).trim()).join(" · "));
        else if (row.__t) {
          set(row, "innerHTML", "");
          items.slice(0, 3).forEach((it) => { const c = row.__t.cloneNode(true), l = leaves(c); if (l.length >= 2) { const sp = /^\s/.test(l[1].nodeValue) || l[1].parentNode === l[0].parentNode ? " " : ""; l[0].nodeValue = it[0]; l[1].nodeValue = it[1] ? sp + it[1] : ""; l.slice(2).forEach((z) => (z.nodeValue = "")); } else if (l[0]) l[0].nodeValue = (it[0] + " " + it[1]).trim(); row.append(c); });
        }
      } else if (items.length) {
        const anchor = hero || d.querySelector(".tabs,.mtag");
        if (anchor) {
          const r = d.createElement("div"); r.dataset.cz = 1; r.style.cssText = "display:flex;gap:8px;overflow-x:auto;padding:12px 16px;scrollbar-width:none;max-width:1240px;margin:0 auto";
          r.innerHTML = items.map((it) => `<span style="flex:none;font:600 12px/1.2 system-ui,sans-serif;padding:7px 11px;border-radius:20px;background:color-mix(in srgb,currentColor 8%,transparent)">${esc((it[0] + " " + it[1]).trim())}</span>`).join("");
          anchor.classList.contains("tabs") ? anchor.before(r) : anchor.after(r);
        }
      }
    }

    // sections
    (tc.secs || []).forEach(([sel]) => { if (!(L.hide || {})[sel]) return; const e = d.querySelector(sel); if (e) css(e.closest("section") || e, "display", "none"); });

    // corners
    if (L.corners === "sharp") d.querySelectorAll("body *").forEach((e) => { const cs = w.getComputedStyle(e), r = parseFloat(cs.borderTopLeftRadius); if (!r || cs.borderTopLeftRadius.includes("%")) return; const b = e.getBoundingClientRect(); if (b.width && Math.abs(b.width - b.height) < 4 && r >= b.width / 2 - 1) return; css(e, "border-radius", "0"); });
    if (ovFix) ovFix();

    // social links in the footer
    const LK = L.links || {}, wa = (L.wa != null ? String(L.wa) : store.wa || "").replace(/\D/g, "").replace(/^0/, "234");
    if (L.wa != null && wa) d.querySelectorAll('a[href*="wa.me"]').forEach((a) => { const h = a.getAttribute("href"), q = h.includes("?") ? h.slice(h.indexOf("?")) : ""; set(a, "href", `https://wa.me/${wa}${q}`); });
    const SOC = [
      ["WhatsApp", wa && `https://wa.me/${wa}`, '<path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3Z"/><path d="M8.6 8.3c.2-.4.4-.4.7-.4h.5c.2 0 .4 0 .5.4l.7 1.6c.1.2 0 .4-.1.6l-.5.6c-.1.1-.2.3 0 .5.5.9 1.3 1.7 2.3 2.2.2.1.4.1.5-.1l.6-.7c.2-.2.4-.2.6-.1l1.5.7c.3.1.4.3.3.6-.2.9-1 1.6-2 1.6-2.7-.2-5.6-3-5.8-5.6 0-.7.2-1.4.7-1.9Z" fill="currentColor" stroke="none"/>'],
      ["Instagram", LK.ig && `https://instagram.com/${LK.ig.replace(/^@/, "")}`, '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r="1" fill="currentColor" stroke="none"/>'],
      ["TikTok", LK.tt && `https://tiktok.com/@${LK.tt.replace(/^@/, "")}`, '<path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.4 2.6 2 4.2 4.5 4.5"/>'],
      ["Facebook", LK.fb && (LK.fb.startsWith("http") ? LK.fb : "https://" + LK.fb.replace(/^\/+/, "")), '<path d="M14.5 8H16V4.5h-2.2C11.5 4.5 10.5 6 10.5 8v2H8.5v3.4h2V21h3.4v-7.6h2.2l.4-3.4h-2.6V8.6c0-.4.2-.6.6-.6Z"/>'],
    ].filter((x) => x[1]);
    const ftS = d.querySelector("footer");
    if (ftS && L.links && SOC.length) {
      const row = d.createElement("div"); row.dataset.cz = 1; const al = w.getComputedStyle(ftS).textAlign;
      row.style.cssText = `display:flex;gap:10px;flex-wrap:wrap;justify-content:${al === "center" ? "center" : "flex-start"};margin:14px 0 6px;position:relative;z-index:1`;
      row.innerHTML = SOC.map(([n, u, ic]) => `<a href="${esc(u)}" target="_blank" rel="noopener" aria-label="${n}" title="${n}" style="width:38px;height:38px;border-radius:50%;display:grid;place-items:center;border:1px solid color-mix(in srgb,currentColor 30%,transparent);color:inherit;text-decoration:none"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ic}</svg></a>`).join("");
      let pw = [...ftS.querySelectorAll("*")].filter((e) => /Powered by/i.test(e.textContent) && ![...e.children].some((c) => /Powered by/i.test(c.textContent))).pop();
      while (pw && pw.parentElement !== ftS && pw.parentElement.children.length === 1) pw = pw.parentElement;
      while (pw && w.getComputedStyle(pw).display.startsWith("inline") && pw.parentElement !== ftS) pw = pw.parentElement;
      pw ? pw.before(row) : ftS.append(row);
    }

    if (A) {
      // fixed template colours that still use the original accent
      const O = tc.acc.map((v) => root.__o[v]).filter((v) => /^#[0-9a-f]{6}$/i.test(v || "")).map(hexRgb);
      const nearO = (s) => { const m = s && s.match(/[\d.]+/g); if (!m || (m[3] !== undefined && +m[3] < 0.3)) return false; return O.some((o) => Math.abs(m[0] - o[0]) < 8 && Math.abs(m[1] - o[1]) < 8 && Math.abs(m[2] - o[2]) < 8); };
      if (O.length) d.querySelectorAll("body *").forEach((e) => { if (e.dataset.cz || e.closest('a.wa,[href*="wa.me"]')) return; const c = w.getComputedStyle(e); if (nearO(c.backgroundColor)) css(e, "background-color", A); if (nearO(c.color)) css(e, "color", A); if (nearO(c.borderTopColor)) css(e, "border-color", A); });
      // footer follows the brand colour only where the template gives the footer its own colour
      const ft = d.querySelector("footer"), opq = (e) => { while (e) { const m = w.getComputedStyle(e).backgroundColor.match(/[\d.]+/g); if (m && (m[3] === undefined || +m[3] > 0.5)) return rgbHex(m.slice(0, 3).map(Number)); e = e.parentElement; } return "#FFFFFF"; };
      if (ft) {
        if (!ft.__bg) ft.__bg = opq(ft);
        const fOwn = ft.__bg, kind = contrast(fOwn, opq(d.body)) < 1.1 ? null : lumi(fOwn) < 0.2 ? "deep" : "tint";
        const mix = (a, b, k) => rgbHex(hexRgb(a).map((v, i) => v * k + hexRgb(b)[i] * (1 - k)));
        if (kind === "deep") {
          let D = A, k = 0; while (contrast(D, "#FFFFFF") < 8 && k < 30) { D = rgbHex(hexRgb(D).map((v) => v * 0.88)); k++; }
          css(ft, "background", D);
          const walk = (e) => [...e.children].forEach((c) => { if (c.dataset.cz) return; const bg = w.getComputedStyle(c).backgroundColor.match(/[\d.]+/g); if (bg && (bg[3] === undefined || +bg[3] > 0.5)) return; css(c, "color", "rgba(255,255,255,.86)"); css(c, "border-color", "rgba(255,255,255,.16)"); walk(c); });
          css(ft, "color", "rgba(255,255,255,.86)"); walk(ft);
        } else if (kind === "tint") { css(ft, "background", mix(A, fOwn, 0.17)); css(ft, "border-top", "1px solid " + mix(A, fOwn, 0.32)); }
      }
      // readable text on the brand colour, following each button's original design
      const ar = hexRgb(A), near = (s) => { const m = s.match(/[\d.]+/g); return m && (m[3] === undefined || +m[3] > 0.9) && Math.abs(m[0] - ar[0]) < 6 && Math.abs(m[1] - ar[1]) < 6 && Math.abs(m[2] - ar[2]) < 6; };
      const [BA0, tx0] = btnPair(A);
      d.querySelectorAll("button,a,span,b,i,div,em,small").forEach((e) => {
        if (e.dataset.cz || !near(w.getComputedStyle(e).backgroundColor)) return;
        const oc = w.getComputedStyle(e).color.match(/[\d.]+/g).slice(0, 3).map(Number), dark = lumi(rgbHex(oc)) < 0.4;
        let BA = BA0, tx = tx0;
        if (dark && contrast(A, "#111111") >= 4.5) { BA = A; tx = rgbHex(oc); } else if (dark && contrast(A, "#FFFFFF") >= 4.5) { BA = A; tx = "#FFFFFF"; }
        if (BA !== A) css(e, "background-color", BA); css(e, "color", tx);
        e.querySelectorAll("*").forEach((c) => { const bg = w.getComputedStyle(c).backgroundColor.match(/[\d.]+/g); if (!near(w.getComputedStyle(c).backgroundColor) && bg && bg[3] === "0") css(c, "color", tx); });
      });
    }

    // SabiCart's badge keeps SabiCart's look, whatever the seller's colour and corners
    pows.forEach((e) => { css(e, "border-radius", e.__c[3]); if (e.matches("a.pow i, a.scpow i")) { css(e, "background-color", "#10B981"); css(e, "color", "#FFFFFF"); } else { css(e, "color", e.__c[1]); css(e, "border-color", e.__c[2]); if (e.matches("a.pow, a.scpow")) css(e, "background-color", e.__c[0]); } });
    // re-apply when the template redraws itself (opening a product, switching tabs)
    mo = new MutationObserver(() => { clearTimeout(tm); tm = setTimeout(apply, 180); });
    mo.observe(d.body, { childList: true, subtree: true });
  }

  const start = () => { try { apply(); } catch (e) { console.warn("SabiCart look:", e); } };
  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", () => setTimeout(start, 0));
  else setTimeout(start, 0);

  // dashboard live preview
  if (w.parent !== w && /[?&]cz=1/.test(location.search)) {
    w.addEventListener("message", (e) => {
      if (e.origin !== location.origin || !e.data || e.data.type !== "sc-look") return;
      L = e.data.look || {};
      clearTimeout(tm); tm = setTimeout(start, 30);
    });
    w.parent.postMessage({ type: "sc-look-ready" }, location.origin);
  }
})();
