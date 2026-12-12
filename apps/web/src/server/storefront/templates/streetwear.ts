import { choicePrices, rep, replaceProducts } from "../patch-utils";
import { hashWiring } from "./hash";

/** Òru Wear (Dark Streetwear): full-bleed hero, ticker, drop grid with chips, lookbook rail, saved items. */
export function streetwear(h: string): string {
  h = replaceProducts(
    h,
    "(()=>{const CK={};SC.cats.forEach((c,i)=>CK[c]='k'+i);return SC.products.map(x=>{const o=SC.oneOpt(x.o);return {id:x.id,name:SC.esc(x.n),fit:SC.esc(x.sum),price:x.p,cat:CK[x.c],alt:x.img.length>1?x.id+'~1':null,ot:o?o.t:null,sizes:o?o.v:['One size'],stock:x.stock==null?99:Math.max(x.stock,0),tag:x.was?'Sale':x.isNew&&SC.products.length>4?'New':'',d:SC.esc(x.d),dh:SC.descHtml(x,true),raw:x}})})()",
  );
  h = rep(h, "const N=n=>'₦'+n.toLocaleString('en-NG');", "const N=SC.N;");
  h = rep(
    h,
    /const AREAS=\[[^\n]*\];/,
    "const AREAS=SC.store.zones.filter(z=>!z.m||z.m==='FIXED'||z.pickup).map(z=>[z.n,z.pickup?0:z.fee]);",
  );
  h = rep(
    h,
    /const CATS=\{[^\n]*\};/,
    "const CATS={new:'All products',...Object.fromEntries(SC.cats.map((c,i)=>['k'+i,SC.esc(c)]))};\n{const ck=Object.entries(CATS).filter(([k])=>k[0]=='k');document.querySelector('.pillnav').innerHTML=(ck.length>1?ck:[]).slice(0,5).map(([k,v])=>`<a href=\"#c-${k}\">${v.toUpperCase()}</a>`).join('');document.getElementById('mnav').innerHTML=Object.entries(CATS).map(([k,v])=>`<a href=\"#c-${k}\">${v}</a>`).join('')+'<a href=\"#saved\">Saved</a>'}",
  );
  h = rep(h, "const FREE=80000;", "const FREE=SC.store.freeMin==null?Infinity:SC.store.freeMin;");
  h = rep(h, "const img=(id,sm)=>`", "const img=(id,sm)=>SC.pic(id,sm)||`");
  h = rep(h, "'oru-bag'", "'sc-bag-'+SC.store.slug", { all: true });
  h = rep(h, "'oru-saved'", "'sc-saved-'+SC.store.slug", { all: true });
  // Header, nav, search, footer
  h = rep(
    h,
    '<a class="logo" href="#home">ÒRU<span>.</span>WEAR</a>',
    '<a class="logo" href="#home">%%NAME_UP%%</a>',
  );
  h = rep(
    h,
    /<nav class="pillnav" aria-label="Categories">.*?<\/nav>/,
    '<nav class="pillnav" aria-label="Categories"></nav>',
  );
  h = rep(
    h,
    /<nav class="mnav" id="mnav" aria-label="Mobile">.*?<\/nav>/,
    '<nav class="mnav" id="mnav" aria-label="Mobile"></nav>',
  );
  h = rep(h, 'placeholder="Search hoodies, cargos, puffers…"', 'placeholder="Search products"');
  h = rep(
    h,
    "'<p style=\"color:var(--mut)\">No match. Try “hoodie” or “puffer”.</p>'",
    "'<p style=\"color:var(--mut)\">No match.</p>'",
  );
  h = rep(
    h,
    /<footer><div class="wrap"><b>ÒRU\.WEAR<\/b> · [^<]*<br>/,
    '<footer><div class="wrap"><b>%%NAME_UP%%</b> · %%FOOT%%<br>',
  );
  // Home
  h = rep(
    h,
    '<span class="drop"><i></i>DROP 04 · LIVE NOW</span><h1>After dark<br>collection</h1>',
    '<span class="drop"><i></i>NEW IN</span><h1>%%NAME%%</h1>',
  );
  h = rep(h, /<p>Heavyweight hoodies[^<]*<\/p>/, "${SC.store.desc?`<p>${SC.esc(SC.store.desc)}</p>`:''}");
  h = rep(
    h,
    '<button class="go" data-go="p-hoodie">Shop the hoodie · ${N(32000)}</button>',
    '${SC.hero?`<button class="go" data-go="p-${SC.hero.id}">Shop ${SC.esc(SC.hero.n)} · ${N(SC.hero.p)}</button>`:\'\'}',
  );
  h = rep(
    h,
    '<button class="go ghost" data-go="c-new">See the drop</button></div><div class="cd" id="cd"></div>',
    '<button class="go ghost" data-go="c-new">Shop all</button></div>',
  );
  h = rep(
    h,
    "<div class=\"tick\" aria-hidden=\"true\"><div>${Array(2).fill(['FREE DELIVERY IN LAGOS OVER ₦80,000','NEW DROP EVERY FRIDAY','PAY BY CARD, TRANSFER OR USSD','SIZES S TO XL','EXCHANGE WITHIN 3 DAYS']).flat()",
    "${SC.perks.length?'':'<!--'}<div class=\"tick\" aria-hidden=\"true\"><div>${Array(4).fill(SC.perks.map(x=>SC.esc(x).toUpperCase())).flat()",
  );
  h = rep(
    h,
    "`<span>${t}</span>`).join('')}</div></div>`}",
    "`<span>${t}</span>`).join('')}</div></div>${SC.perks.length?'':'-->'}`}",
  );
  h = rep(h, "<h2>${c?CATS[c]:'The drop'}</h2>", "<h2>${c?CATS[c]:'Shop'}</h2>");
  h = rep(
    h,
    '${Object.entries(CATS).map(([k,v])=>`<button class="chip"',
    '${(SC.cats.length>1?Object.entries(CATS):[]).map(([k,v])=>`<button class="chip"',
  );
  h = rep(
    h,
    "<div class=\"grid\">${list.map(card).join('')}</div></div></section>",
    "<div class=\"grid\">${list.map(card).join('')||'<p style=\"color:var(--mut)\">New pieces are coming soon.</p>'}</div></div></section>",
  );
  h = rep(
    h,
    '${c?\'\':`<section class="sec" style="padding-top:0"><div class="wrap"><div class="sh"><h2>Lookbook</h2>',
    '${c||P.length<5?\'\':`<section class="sec" style="padding-top:0"><div class="wrap"><div class="sh"><h2>Lookbook</h2>',
  );
  h = rep(
    h,
    "${['hoodie-charcoal','puffer','tracksuit','tee','runner'].map(id=>{const p=byId(id);",
    "${P.slice(0,6).map(p=>{const id=p.id;",
  );
  // Product page
  h = rep(h, '<div class="fit">${p.fit} · ${p.d}</div>', '<div class="fit">${p.fit}</div>');
  h = rep(h, "'In stock · ships in 24 hours'", "'In stock'");
  h = rep(
    h,
    "<div class=\"lb\">Size ${sel.s?'· '+sel.s:''}</div>",
    "<div class=\"lb\">${SC.optLabel(p)} ${sel.s?'· '+sel.s:''}</div>",
  );
  h = rep(h, "'Pick your size first.'", "'Pick '+SC.optLabel(p).toLowerCase()+' first.'");
  h = rep(
    h,
    "const draw=()=>{const fee=AREAS[area][1];",
    "const draw=()=>{const fee=(AREAS[area]||[0,0])[1];",
  );
  h = rep(
    h,
    '<div style="margin-top:18px"><div class="lb">Delivery selector</div>',
    "${AREAS.length?'':'<!--'}<div style=\"margin-top:18px\"><div class=\"lb\">Delivery</div>",
  );
  h = rep(
    h,
    "City delivery: ${a[0]} · ${N(a[1])}</option>`).join('')}</select></div>",
    "${a[0]} · ${a[1]?N(a[1]):'Free'}</option>`).join('')}</select></div>${AREAS.length?'':'-->'}",
  );
  h = rep(
    h,
    /<div class="notes"><div><b>24h<\/b>.*?<\/div><\/div><\/div><\/div><\/div><\/section>/,
    '${p.dh?`<div class="fit" style="margin-top:18px;line-height:1.6">${p.dh}</div>`:\'\'}</div></div></div></section>',
  );
  h = rep(
    h,
    "const feeFor=()=>sub()>=FREE&&area==0?0:AREAS[area][1];",
    "const feeFor=()=>sub()>=FREE?0:(AREAS[area]||[0,0])[1];",
  );
  h = rep(
    h,
    'F.innerHTML=`<div style="font-size:13px;color:var(--mut)">${left?`Add <b style="color:#fff">${N(left)}</b> for free Lagos delivery`:\'You get <b style="color:var(--go)">free Lagos delivery</b>\'}</div><div class="prog"><i style="width:${Math.min(100,s/FREE*100)}%"></i></div>',
    'F.innerHTML=`${FREE==Infinity?\'\':`<div style="font-size:13px;color:var(--mut)">${left?`Add <b style="color:#fff">${N(left)}</b> for free delivery`:\'You get <b style="color:var(--go)">free delivery</b>\'}</div><div class="prog"><i style="width:${Math.min(100,s/FREE*100)}%"></i></div>`}',
  );
  h = rep(h, "<small>Size ${b.s}</small>", "<small>${b.s}</small>", { all: true });
  h = hashWiring(h, {
    items:
      "bag.map(b=>{const p=byId(b.id);return{id:p.id,n:p.raw.n,p:uP(p,b.s),q:b.q,o:b.s=='One size'?'':b.s,img:img(p.id,1)}})",
  });
  h = choicePrices(h);
  return h;
}
