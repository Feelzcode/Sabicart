import { choicePrices, rep, replaceProducts } from "../patch-utils";
import { hashWiring } from "./hash";

/** Àṣà Atelier (Warm Editorial): hash-routed pages, size picker, bag drawer. */
export function atelier(h: string): string {
  h = replaceProducts(
    h,
    "SC.products.map(x=>{const o=SC.oneOpt(x.o);return {id:x.id,name:SC.esc(x.n),price:x.p,cat:x.c,ot:o?o.t:null,sizes:o?o.v:['One size'],fab:null,stock:x.stock==null?99:Math.max(x.stock,0),tag:x.was?'Sale':x.isNew&&SC.products.length>4?'New':'',desc:SC.esc(x.sum),fit:SC.descHtml(x,true),raw:x}})",
  );
  h = rep(h, "const N=n=>'₦'+n.toLocaleString('en-NG');", "const N=SC.N;");
  h = rep(
    h,
    /const AREAS=\[[^\n]*\];/,
    "const AREAS=SC.store.zones.filter(z=>!z.m||z.m==='FIXED'||z.pickup).map(z=>[z.n,z.pickup?0:z.fee]);",
  );
  h = rep(h, "const img=(id,sm)=>`", "const img=(id,sm)=>SC.pic(id,sm)||`");
  h = rep(h, "'asa-bag'", "'sc-bag-'+SC.store.slug", { all: true });
  // Header, drawer, search, footer
  h = rep(
    h,
    '<a class="brand" href="#home">ÀṢÀ ATELIER</a>',
    '<a class="brand" href="#home">%%NAME_UP%%</a>',
  );
  h = rep(
    h,
    /<nav class="main" aria-label="Main">.*?<\/nav>/,
    '<nav class="main" aria-label="Main"><a href="#new">SHOP</a><a href="#shop">ALL PRODUCTS</a></nav>',
  );
  h = rep(
    h,
    /<nav class="drawerNav" id="drawerNav" aria-label="Mobile">.*?<\/nav>/,
    '<nav class="drawerNav" id="drawerNav" aria-label="Mobile"><a href="#home">Home</a><a href="#shop">All products</a></nav>',
  );
  h = rep(h, 'placeholder="Search dresses, kaftans, fabric…"', 'placeholder="Search products"');
  h = rep(
    h,
    "'<p style=\"color:var(--mut)\">No match. Try “dress” or “senator”.</p>'",
    "'<p style=\"color:var(--mut)\">No match.</p>'",
  );
  h = rep(
    h,
    /<div class="cols"><div><b>ÀṢÀ ATELIER<\/b><p>[^<]*<\/p><\/div><div><p>[^<]*<br>[^<]*<\/p><\/div><div><p>[^<]*<\/p><\/div><\/div>/,
    '<div class="cols"><div><b>%%NAME_UP%%</b><p>%%DESC%%</p></div><div><p>%%PERKS%%</p></div><div><p>%%FOOT%%</p></div></div>',
  );
  // Home
  h = rep(
    h,
    /app\.innerHTML=`<section class="hero">.*?<\/section>\n <section class="sec" id="new">/s,
    'app.innerHTML=`<section class="hero">${SC.hero?`<div class="ph"><img src="${img(SC.hero.id)}" alt="${SC.esc(SC.hero.n)}"></div>`:\'\'}<div class="tx"><div class="eyebrow">New in</div><h1>%%NAME%%</h1>${SC.store.desc?`<p>${SC.esc(SC.store.desc)}</p>`:\'\'}<div class="row2">${SC.hero?`<button class="cta" data-go="p-${SC.hero.id}">Shop the look · ${N(SC.hero.p)}</button>`:\'\'}<button class="cta ghost" data-go="shop">See all pieces</button></div></div></section>\n <section class="sec" id="new">',
  );
  h = rep(h, "<h2>New arrivals</h2>", "<h2>Shop</h2>");
  h = rep(
    h,
    "${['All','Women','Men','Accessories','Fabric'].map(",
    "${(SC.cats.length>1?['All',...SC.cats]:[]).map(",
  );
  h = rep(
    h,
    "<div class=\"grid\">${list.map(card).join('')}</div>",
    "<div class=\"grid\">${list.map(card).join('')||'<p style=\"color:var(--mut)\">New pieces are coming soon.</p>'}</div>",
  );
  h = rep(h, /\n <section id="editorial">.*?<\/section>`;/s, "`;");
  h = rep(h, "home(['new','shop','editorial','story'].includes(h)", "home(['new','shop'].includes(h)");
  // Product page
  h = rep(h, '<div class="zoom"><img src="${img(p.id)}"', '<div class="zoom"><img src="${img(p.id+\'~1\')}"');
  h = rep(
    h,
    "<div class=\"lbl\">Size <span>${sel.s||'Choose one'}</span></div>",
    "<div class=\"lbl\">${SC.optLabel(p)} <span>${sel.s||'Choose one'}</span></div>",
  );
  h = rep(h, "'Please choose your size.'", "'Please choose '+SC.optLabel(p).toLowerCase()+'.'");
  h = rep(h, "'In stock · ships in 5–7 days'", "'In stock'");
  h = rep(h, '<div class="pay">Card · Bank transfer · USSD, secured by Paystack on live stores</div>', "");
  h = rep(h, "<summary>Fit and size</summary><p>${p.fit}</p>", "<summary>Details</summary>${p.fit}");
  h = rep(
    h,
    /<details><summary>Delivery<\/summary><p>[^<]*<\/p><\/details><details><summary>Exchanges<\/summary><p>[^<]*<\/p><\/details>/,
    "<details><summary>Delivery</summary>${SC.zonesHtml()}</details><details><summary>Returns</summary>${SC.returnsHtml()}</details>",
  );
  // Checkout and links
  h = hashWiring(h, {
    items:
      "bag.map(b=>{const p=byId(b.id);return{id:p.id,n:p.raw.n,p:uP(p,b.s),q:b.q,o:opt(b),img:img(p.id,1)}})",
    empty: "shop",
  });
  h = choicePrices(h);
  return h;
}
