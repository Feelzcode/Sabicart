import { rep, replaceProducts } from "../patch-utils";
import { hashWiring } from "./hash";

/** Gidi Devices (Clean Tech): search-first header, category rail, spec-style product page. */
export function gadgets(h: string): string {
  h = replaceProducts(
    h,
    "(()=>{const CK={};SC.cats.forEach((c,i)=>CK[c]='k'+i);return SC.products.map(x=>({id:x.id,name:SC.esc(x.n),cat:CK[x.c],tag:SC.esc(x.f.length?x.f.slice(0,3).join(' · '):x.sum),pics:x.img.length?x.img.map((_,i)=>i?x.id+'~'+i:x.id):[x.id],base:x.p,opts:Object.fromEntries(x.o.map(g=>[SC.esc(g.t),g.v.map((v,j)=>[SC.esc(v),g.a?g.a[j]:0,''])])),cols:[['','',null]],stock:x.stock==null?99:Math.max(x.stock,0),dh:SC.descHtml(x,true),raw:x}))})()",
  );
  h = rep(h, "const N=n=>'₦'+n.toLocaleString('en-NG');", "const N=SC.N;");
  h = rep(
    h,
    /const CATS=\{[^\n]*\};/,
    "const CATS={all:'All products',...Object.fromEntries(SC.cats.map((c,i)=>['k'+i,SC.esc(c)]))};\ndocument.querySelector('.cn').innerHTML=(SC.cats.length>1?Object.entries(CATS):[]).slice(0,7).map(([k,v])=>`<a href=\"#c-${k}\">${v}</a>`).join('');",
  );
  h = rep(
    h,
    /const AREAS=\[[^\n]*\];/,
    "const AREAS=SC.store.zones.filter(z=>!z.m||z.m==='FIXED'||z.pickup).map(z=>[z.n,z.pickup?0:z.fee]);",
  );
  h = rep(h, "const img=(id,sm)=>`", "const img=(id,sm)=>SC.pic(id,sm)||`");
  h = rep(h, "'gidi-bag'", "'sc-bag-'+SC.store.slug", { all: true });
  // Header, search, footer
  h = rep(
    h,
    '<a class="logo" href="#home"><i>G</i>Gidi Devices</a>',
    '<a class="logo" href="#home"><i>%%INITIALS%%</i>%%NAME%%</a>',
  );
  h = rep(h, 'placeholder="Search phones, earbuds, laptops…"', 'placeholder="Search products"');
  h = rep(h, "No match. Try “phone” or “laptop”.", "No match.");
  h = rep(
    h,
    '<small style="color:var(--mut)">From ${N(low(p))}</small>',
    '<small style="color:var(--mut)">${N(low(p))}</small>',
  );
  h = rep(
    h,
    /<nav class="cn" aria-label="Categories">.*?<\/nav>/,
    '<nav class="cn" aria-label="Categories"></nav>',
  );
  h = rep(h, /document\.querySelector\('\[data-deal\]'\)\.onclick=[^\n]*\n/, "");
  h = rep(
    h,
    /<footer><div class="wrap"><b>Gidi Devices<\/b> · [^<]*<br>/,
    '<footer><div class="wrap"><b>%%NAME%%</b> · %%FOOT%%<br>',
  );
  // Home
  h = rep(
    h,
    /<section class="hero">.*?<\/section>\n <section class="sec" style="padding-top:8px">.*?<\/section>\n <section class="sec" id="deal">.*?<\/section>\n/s,
    '<section class="hero"><div class="hcard"><div class="tx"><span class="kick">● New in</span><h1>%%NAME%%</h1>${SC.store.desc?`<p>${SC.esc(SC.store.desc)}</p>`:\'\'}<div style="display:flex;gap:10px;flex-wrap:wrap">${SC.hero?`<button class="bt" data-go="p-${SC.hero.id}">Shop ${SC.esc(SC.hero.n)}</button>`:\'\'}<button class="bt w" data-go="c-all">See all products</button></div>${SC.perks.length?`<div class="trust">${SC.perks.map(x=>`<span>${SC.esc(x)}</span>`).join(\'\')}</div>`:\'\'}</div><div class="ph"><img src="${SC.hero?img(SC.hero.id):\'/templates/gadgets/img/laptop.webp\'}" alt=""></div></div></section>\n ${SC.cats.length>1?`<section class="sec" style="padding-top:8px"><div class="sh"><h2>Shop by category</h2></div><div class="cats">${SC.tiles(5).map((t,i)=>`<button class="cat rv" data-go="c-k${i}"><img src="${t.img}" alt="" loading="lazy"><b>${SC.esc(t.c)}</b><small>${t.n} item${t.n==1?\'\':\'s\'}</small></button>`).join(\'\')}</div></section>`:\'\'}\n',
  );
  h = rep(
    h,
    "<div class=\"grid\">${P.slice(0,4).map(card).join('')}</div></section>",
    "<div class=\"grid\">${P.slice(0,8).map(card).join('')||'<p style=\"color:var(--mut)\">New products are coming soon.</p>'}</div></section>",
  );
  h = rep(h, "<h2>Popular right now</h2>", "<h2>Shop</h2>");
  h = rep(
    h,
    /\n <section class="sec" style="padding-bottom:64px"><div class="why">.*?<\/section><\/div>`;/,
    "</div>`;",
  );
  h = rep(h, "${list.length==1?'device':'devices'}", "${list.length==1?'item':'items'}");
  // Cards and product page
  h = rep(h, "${p.opts.Condition.length>1?'<span class=\"bd\">New & UK used</span>':''}", "");
  h = rep(h, '<div class="pr"><small>From </small>${N(low(p))}</div>', '<div class="pr">${N(low(p))}</div>');
  h = rep(h, "const cond=p.opts.Condition[sel.o.Condition];", "");
  h = rep(h, "-(p.id=='buds'?5000:0)", "");
  h = rep(
    h,
    "${p.id=='buds'?`<span class=\"sv\">Deal: save ${N(5000)}</span>`:''}${sel.o.Condition==1?`<span class=\"sv\">Save ${N(-p.opts.Condition[1][1])} vs new</span>`:''}",
    "",
  );
  h = rep(
    h,
    "<div class=\"badges\"><span class=\"g\">✓ ${cond[2]}</span><span>${p.stock<=3?'Only '+p.stock+' left':'In stock'}</span><span>Same-day Lagos</span></div>",
    "<div class=\"badges\"><span>${p.stock<=3?'Only '+p.stock+' left':'In stock'}</span></div>",
  );
  h = rep(
    h,
    /\n <div class="opt"><div class="lb">Colour <span>\$\{p\.cols\[sel\.c\]\[0\]\}<\/span><\/div>.*?<\/div><\/div>\n/,
    "\n",
  );
  h = rep(h, "Ask about this device on WhatsApp", "Ask about this on WhatsApp");
  h = rep(
    h,
    /<div class="specs"><h3>Specifications<\/h3>.*?<div class="box"><b style="color:var\(--ink\)">In the box:<\/b> \$\{p\.inbox\}<\/div>/,
    '${p.dh?`<div class="specs"><h3>Details</h3>${p.dh}</div>`:\'\'}<div class="specs"><h3>Delivery</h3>${SC.zonesHtml()}<h3>Returns</h3>${SC.returnsHtml()}</div>',
  );
  h = rep(
    h,
    "const v=[...Object.entries(sel.o).map(([k,i])=>p.opts[k][i][0]),p.cols[sel.c][0]].join(' · ');",
    "const v=Object.entries(sel.o).map(([k,i])=>p.opts[k][i][0]).join(' · ');",
  );
  h = hashWiring(h, {
    items:
      "bag.map(b=>{const p=byId(b.id);return{id:p.id,n:p.raw.n,p:b.price,q:b.q,o:b.v,img:img(b.pic,1)}})",
  });
  return h;
}
