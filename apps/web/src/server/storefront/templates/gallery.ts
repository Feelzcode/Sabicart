import { rep, replaceProducts } from "../patch-utils";

/**
 * Jewellery and Boutique (luxe) share one engine: split hero, category tiles,
 * collection with tabs and search, quick view, full product page, bag.
 */
function gallery(h: string, o: { logo: RegExp; crumb: RegExp; eyebrow: string; h1: string }): string {
  h = replaceProducts(
    h,
    "SC.products.map(x=>({id:x.id,n:x.n,p:x.p,c:x.c,img:x.img.length?x.img:[SC.placeholder],tag:x.was?'Sale':x.isNew&&SC.products.length>4?'New':'',o:x.o.map(g=>({t:g.t,v:g.v.map((v,j)=>[v,g.a?g.a[j]:0])})),sum:x.sum,f:x.f,d:x.d}))",
  );
  h = rep(h, "const N=n=>'₦'+Math.round(n).toLocaleString('en-NG');", "const N=SC.N;");
  // Option prices are exact amounts set by the seller, not a share of the product price.
  h = rep(
    h,
    "const price=p=>{const s=st(p);return Math.round(p.p*(1+(p.o||[]).reduce((a,g)=>{const v=g.v.find(x=>x[0]==s.o[g.t]);return a+(v?v[1]:0)},0))/500)*500};",
    "const price=p=>{const s=st(p);return p.p+(p.o||[]).reduce((a,g)=>{const v=g.v.find(x=>x[0]==s.o[g.t]);return a+(v?v[1]:0)},0)};",
  );
  h = rep(h, "<small>+${N(Math.round(p.p*x/500)*500)}</small>", "<small>+${N(x)}</small>");
  h = rep(
    h,
    "const I=n=>`/templates/",
    "const I=n=>n.startsWith('data:')?n:SC.img(n,1400),_I=n=>`/templates/",
  );
  h = rep(h, ",IS=n=>`/templates/", ",IS=n=>n.startsWith('data:')?n:SC.img(n,700),_IS=n=>`/templates/");
  h = rep(h, /const CATS=\[[^\]]*\];/, "const CATS=SC.cats;");
  h = rep(
    h,
    /const ZONES=\[[^\n]*\];/,
    "const ZONES=SC.store.zones.filter(z=>!z.m||z.m==='FIXED'||z.pickup).map(z=>[z.n,z.pickup?0:z.fee]);",
  );
  // Header nav, logo, footer
  h = rep(h, /<nav aria-label="Shop">.*?<\/nav>/, '<nav aria-label="Shop" id="scnav"></nav>');
  h = rep(h, o.logo, '<a class="logo" href="#" data-home>%%NAME_UP%%</a>');
  h = rep(h, /<footer><p>[^<]*<\/p>/, "<footer><p>%%FOOT%%</p>");
  h = rep(
    h,
    "\nconst main=$('#main')",
    "\n$('#scnav').innerHTML=CATS.slice(0,4).map(c=>`<button data-tab=\"${esc(c)}\" data-scroll>${esc(c)}</button>`).join('');\nconst main=$('#main')",
  );
  // Hero: the store's own first product, its name and description.
  h = rep(
    h,
    /<section class="hero">.*?<\/section>/,
    `<section class="hero"><div><small>${o.eyebrow}</small><h1>${o.h1}</h1>\${SC.store.desc?\`<p>\${esc(SC.store.desc)}</p>\`:''}<div class="hbtn"><button class="bg" data-tab="all" data-scroll>Shop the collection</button>\${SC.hero?\`<button class="bo" data-open="\${SC.hero.id}">\${esc(SC.hero.n)}</button>\`:''}</div>\${SC.perks.length?\`<div class="perks">\${SC.perks.map(x=>\`<span>\${esc(x)}</span>\`).join('')}</div>\`:''}</div>\${SC.hero?\`<div class="himg"><img src="\${SC.img(SC.hero.img[0],1400)}" alt="\${esc(SC.hero.n)}"><div class="tg"><b>\${N(SC.hero.p)}</b>\${esc(SC.hero.n)}</div></div>\`:''}</section>`,
  );
  h = rep(
    h,
    /\$\{\[\['[^`]*?\]\]\.map\(\(\[c,i\]\)=>`<button class="tile" data-tab="\$\{c\}" data-scroll><img src="\$\{IS\(i\)\}"[^`]*?`\)\.join\(''\)\}/,
    '${SC.tiles(4).map(t=>`<button class="tile" data-tab="${esc(t.c)}" data-scroll><img src="${t.img}" alt="" loading="lazy"><span><small>${t.n} piece${t.n==1?\'\':\'s\'}</small>${esc(t.c)}</span></button>`).join(\'\')}',
  );
  h = rep(
    h,
    '<section class="sec" style="padding-top:0"><div class="sh"><div><h2>Shop by category</h2>',
    '${SC.cats.length>1?\'\':\'<!--\'}<section class="sec" style="padding-top:0"><div class="sh"><div><h2>Shop by category</h2>',
  );
  h = rep(
    h,
    /(<\/div><\/section>\n <section class="sec" id="coll")/,
    "</div></section>${SC.cats.length>1?'':'-->'}\n <section class=\"sec\" id=\"coll\"",
  );
  h = rep(
    h,
    /\n <section class="sec" style="padding-top:0"><div class="promise">.*?<\/section><\/div>`;grid\(\)\}/,
    "</div>`;grid()}",
  );
  h = rep(
    h,
    "[['all','All'],...CATS.map(c=>[c,c])]",
    "[['all','All'],...(CATS.length>1?CATS:[]).map(c=>[c,c])]",
  );
  h = rep(
    h,
    "$('#grid').innerHTML=L.length?",
    "$('#grid').innerHTML=!P.length?'<div class=\"empty\">New pieces are coming soon.</div>':L.length?",
  );
  // Product page and quick view
  h = rep(h, o.crumb, "<button data-home>%%NAME%%</button>");
  h = rep(h, /\n <p class="note"><i>i<\/i>[^<]*<\/p>/, "");
  h = rep(h, "Buy now with Paystack", "Buy now");
  h = rep(h, "Pay ${N(price(p)*s.q)} with Paystack", "Buy now · ${N(price(p)*s.q)}");
  h = rep(
    h,
    "${esc(p.d).split('\\n\\n').map(x=>`<p>${x}</p>`).join('')}",
    "${p.d?esc(p.d).split(/\\n\\s*\\n/).map(x=>`<p>${x.replace(/\\n/g,'<br>')}</p>`).join(''):''}",
  );
  h = rep(
    h,
    /\$\{acc\('t','Delivery &amp; dispatch'.*?\$\{acc\('r','Returns[^']*'.*?'\)\}/,
    "${ZONES.length?acc('t','Delivery &amp; pickup',`<ul>${ZONES.map(z=>`<li>${esc(z[0])}: ${z[1]?N(z[1]):'Free'}</li>`).join('')}</ul>${SC.store.freeMin!=null?`<p>Free delivery on orders over ${N(SC.store.freeMin)}.</p>`:''}`,s):''}${SC.store.returns?acc('r','Returns',`<p>${esc(SC.store.returns)}</p>`,s):''}",
  );
  h = rep(h, /<p class="small" style="text-align:left;margin:4px 0 0">[^<]*<\/p>/, "");
  h = rep(
    h,
    '.map((x,i)=>`<article class="card" style="animation-delay:${i*50}ms"><button class="im" data-open="${x.id}">',
    '.map((x,i)=>`<article class="card" style="animation-delay:${i*50}ms"><button class="im" data-open="${x.id}" aria-label="${esc(x.n)}">',
  );
  h = rep(
    h,
    "rel=P.filter(x=>x.id!=p.id&&(x.c==p.c||x.tag)).slice(0,3)",
    "rel=[...P.filter(x=>x.id!=p.id&&x.c==p.c),...P.filter(x=>x.id!=p.id&&x.c!=p.c)].slice(0,3)",
  );
  h = rep(h, "${esc(i.o)} · Qty", "${i.o?esc(i.o)+' · ':''}Qty", { all: true });
  // Real checkout, links and deep links
  h = rep(
    h,
    "function checkout(items){",
    "function checkout(items){closeAll();SC.checkout(items.map(i=>({id:i.id,n:i.n,p:i.p,q:i.q,o:i.o,img:i.img})),()=>{bag=bag.filter(b=>!items.includes(b));drawBag()})}\nfunction _sampleCheckout(items){",
  );
  h = rep(h, "function drawList(){", "function drawList(){SC.track(null);");
  h = rep(h, "function drawProduct(){", "function drawProduct(){SC.track(cur.id);");
  h = rep(
    h,
    "\nrender();drawBag();",
    "\nif(SC.open){cur=P.find(p=>p.id==SC.open);if(cur)view='product'}render();drawBag();",
  );
  return h;
}

export const jewellery = (h: string) =>
  gallery(h, {
    logo: /<a class="logo" href="#" data-home>ỌṢỌ<small>FINE JEWELLERY<\/small><\/a>/,
    crumb: /<button data-home>Ọ̀ṣọ́<\/button>/,
    eyebrow: "New in",
    h1: "Pieces <em>made to be kept.</em>",
  });

export const luxe = (h: string) =>
  gallery(h, {
    logo: /<a class="logo" href="#" data-home>ÌFÉ<small>BOUTIQUE · LAGOS<\/small><\/a>/,
    crumb: /<button data-home>Ìfé<\/button>/,
    eyebrow: "Considered pieces",
    h1: "Timeless, <em>made to be carried.</em>",
  });
