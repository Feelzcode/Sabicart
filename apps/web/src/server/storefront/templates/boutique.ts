import { choicePrices, rep, replaceProducts } from "../patch-utils";
import { hashWiring } from "./hash";

/** Sage Studio (Social Boutique): profile header, highlight circles, feed, app-style tab bar. */
export function boutique(h: string): string {
  h = replaceProducts(
    h,
    "SC.products.map(x=>{const o=SC.oneOpt(x.o);return {id:x.id,name:SC.esc(x.n),price:x.p,cat:x.c,ot:o?o.t:null,sizes:o?o.v:['One size'],stock:x.stock==null?99:Math.max(x.stock,0),desc:SC.esc(x.sum),mat:SC.descHtml(x,true),raw:x}})",
  );
  h = rep(h, "const N=n=>'₦'+n.toLocaleString('en-NG');", "const N=SC.N;");
  h = rep(
    h,
    /const AREAS=\[[^\n]*\];/,
    "const AREAS=SC.store.zones.filter(z=>!z.m||z.m==='FIXED'||z.pickup).map(z=>[z.n,z.pickup?0:z.fee]);",
  );
  h = rep(h, "const img=(id,sm)=>`", "const img=(id,sm)=>SC.pic(id,sm)||`");
  h = rep(h, "'sage-bag'", "'sc-bag-'+SC.store.slug", { all: true });
  h = rep(
    h,
    ".meta i{width:18px;height:18px;border-radius:50%;background:url(/templates/boutique/img/shirt-dress-sm.webp) 50% 12%/cover}",
    ".meta i{width:18px;height:18px;border-radius:50%;background:var(--sage,#8FA88A)}",
  );
  h = rep(h, "sagestudio", "${SC.store.slug}", { all: true });
  h = rep(h, '<a class="logo" href="#home">SAGE STUDIO</a>', '<a class="logo" href="#home">%%NAME_UP%%</a>');
  h = rep(
    h,
    /<footer><div class="wrap"><b>SAGE STUDIO<\/b><p>[^<]*<\/p>/,
    '<footer><div class="wrap"><b>%%NAME_UP%%</b><p>%%FOOT%%</p>',
  );
  h = rep(h, 'placeholder="Search linen dresses, sets, bags…"', 'placeholder="Search products"');
  h = rep(
    h,
    "'<p style=\"color:var(--mut)\">No match. Try “dress” or “set”.</p>'",
    "'<p style=\"color:var(--mut)\">No match.</p>'",
  );
  h = rep(h, "+' '+p.col[0]+' '+p.desc", "+' '+p.desc");
  // Profile header
  const av = "${SC.store.logo?SC.img(SC.store.logo,300):SC.hero?img(SC.hero.id,1):SC.placeholder}";
  h = rep(
    h,
    '<div class="av"><img src="${img(\'shirt-dress\',1)}" alt="Sage Studio"></div>',
    `<div class="av"><img src="${av}" alt=""></div>`,
  );
  h = rep(h, "<h1>SAGE STUDIO</h1>", "<h1>%%NAME_UP%%</h1>");
  h = rep(
    h,
    /<p class="bio">[^<]*<\/p>/,
    "${SC.store.desc?`<p class=\"bio\">${SC.esc(SC.store.desc)}</p>`:''}",
  );
  h = rep(
    h,
    '<button class="pill pri" data-go="p-shirt-dress">Shop new in</button>',
    '${SC.hero?`<button class="pill pri" data-go="p-${SC.hero.id}">Shop new in</button>`:\'\'}',
  );
  h = rep(
    h,
    "<div class=\"hl\">${['All','Dresses','Sets','Bags'].map(c=>{const f=c=='All'?P[1]:P.find(p=>p.cat==c);return `<button data-cat=\"${c}\" aria-pressed=\"${c==cat}\"><span class=\"c\"><img src=\"${img(f.id,1)}\" alt=\"\"></span>${c}</button>`}).join('')}</div>",
    '${SC.cats.length>1?`<div class="hl">${[\'All\',...SC.cats].map(c=>{const f=c==\'All\'?P[0]:P.find(p=>p.cat==c);return `<button data-cat="${SC.esc(c)}" aria-pressed="${c==cat}"><span class="c"><img src="${f?img(f.id,1):SC.placeholder}" alt=""></span>${SC.esc(c)}</button>`}).join(\'\')}</div>`:\'\'}',
  );
  h = rep(
    h,
    "<div class=\"feed\">${list.map(post).join('')}</div></div>`}",
    "<div class=\"feed\">${list.map(post).join('')||'<p style=\"color:var(--mut);padding:20px\">New products are coming soon.</p>'}</div></div>`}",
  );
  h = rep(h, "P.filter(p=>p.cat!='Bags').map(", "P.map(");
  h = rep(h, "background:url(${img('shirt-dress',1)}) 50% 12%/cover", `background:url(${av}) 50% 12%/cover`);
  // Product page
  h = rep(h, '<div class="z"><img src="${img(p.id)}"', '<div class="z"><img src="${img(p.id+\'~1\')}"');
  h = rep(h, "const fam=P.filter(x=>x.fam==p.fam);", "");
  h = rep(
    h,
    /\n <div class="lb">Color <span>\$\{p\.col\[0\]\}<\/span><\/div><div class="cols">.*?<\/div>\n/,
    "\n",
  );
  h = rep(
    h,
    "<div class=\"lb\">Size <span>${sel.s||'Choose one'}</span></div>",
    "<div class=\"lb\">${SC.optLabel(p)} <span>${sel.s||'Choose one'}</span></div>",
  );
  h = rep(h, "'Please choose a size.'", "'Please choose '+SC.optLabel(p).toLowerCase()+'.'");
  h = rep(h, "'In stock · ships in 1–3 days'", "'In stock'");
  h = rep(
    h,
    /<details open><summary>Product details<\/summary><p>\$\{p\.mat\}<\/p><\/details>.*?<\/details><\/div><\/div><\/section>/,
    "<details open><summary>Product details</summary>${p.mat}</details><details><summary>Delivery</summary>${SC.zonesHtml()}</details><details><summary>Returns</summary>${SC.returnsHtml()}</details></div></div></section>",
  );
  h = rep(h, "<small>${p.col[0]} · ${b.s}</small>", "<small>${b.s}</small>", { all: true });
  h = rep(
    h,
    '<small style="color:var(--mut)">${b.s}</small>',
    '<small style="color:var(--mut)">${b.s}</small>',
    { optional: true },
  );
  h = hashWiring(h, {
    items:
      "bag.map(b=>{const p=byId(b.id);return{id:p.id,n:p.raw.n,p:uP(p,b.s),q:b.q,o:b.s=='One size'?'':b.s,img:img(p.id,1)}})",
  });
  h = choicePrices(h);
  return h;
}
