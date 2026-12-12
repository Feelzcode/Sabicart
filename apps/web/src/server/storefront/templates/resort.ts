import { choicePrices, rep, replaceProducts } from "../patch-utils";
import { hashWiring } from "./hash";

/** Ìmọ́lẹ̀ Resort (Cream Luxury): banner, trending grid, category tiles, listing pages with filters. */
export function resort(h: string): string {
  h = replaceProducts(
    h,
    "(()=>{const CK={};SC.cats.forEach((c,i)=>CK[c]='k'+i);return SC.products.map(x=>{const o=SC.oneOpt(x.o);return {id:x.id,name:SC.esc(x.n),sub:SC.esc(x.sum),price:x.p,cat:CK[x.c],ot:o?o.t:null,sizes:o?o.v:['One size'],stock:x.stock==null?99:Math.max(x.stock,0),isNew:x.isNew,d:SC.descHtml(x,true),raw:x}})})()",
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
    "const CATS={all:'Shop all',...(P.some(p=>p.isNew)&&P.length>4?{new:'New arrivals'}:{}),...Object.fromEntries(SC.cats.map((c,i)=>['k'+i,SC.esc(c)]))};\n{const ck=Object.entries(CATS).filter(([k])=>k[0]=='k');document.getElementById('scddm').innerHTML=Object.entries(CATS).map(([k,v])=>`<a href=\"#c-${k}\">${v}</a>`).join('');document.querySelector('nav.tn').insertAdjacentHTML('beforeend',ck.slice(0,4).map(([k,v])=>`<a href=\"#c-${k}\">${v.toUpperCase()}</a>`).join(''));document.getElementById('mnav').innerHTML='<a href=\"#shop\">Search</a>'+Object.entries(CATS).map(([k,v])=>`<a href=\"#c-${k}\">${v}</a>`).join('')}",
  );
  h = rep(h, "const img=(id,sm)=>`", "const img=(id,sm)=>SC.pic(id,sm)||`");
  h = rep(h, "'imole-bag'", "'sc-bag-'+SC.store.slug", { all: true });
  // Header, nav, footer
  h = rep(
    h,
    '<a class="logo" href="#home">Ìmọ́lẹ̀ <small>Resort</small></a>',
    '<a class="logo" href="#home">%%NAME%%</a>',
  );
  h = rep(
    h,
    /<div class="ddm">.*?<\/div><\/div>\n<a href="#c-new">.*?<\/nav>/,
    '<div class="ddm" id="scddm"></div></div>\n</nav>',
  );
  h = rep(
    h,
    /<nav class="mnav" id="mnav" aria-label="Mobile">.*?<\/nav>/,
    '<nav class="mnav" id="mnav" aria-label="Mobile"></nav>',
  );
  h = rep(
    h,
    /<footer><div class="wrap"><b>Ìmọ́lẹ̀ Resort<\/b> · [^<]*<br>/,
    '<footer><div class="wrap"><b>%%NAME%%</b> · %%FOOT%%<br>',
  );
  h = rep(h, "Chat with a stylist", "Chat with us", { all: true });
  // Home
  h = rep(
    h,
    /<section class="ban">.*?<\/section>\n/,
    '<section class="ban"><img src="/templates/resort/img/banner.webp" alt=""><div class="tx"><small>NEW IN</small><h1>%%NAME%%</h1>${SC.store.desc?`<p>${SC.esc(SC.store.desc)}</p>`:\'\'}<div style="display:flex;gap:10px;flex-wrap:wrap">${SC.hero?`<button class="bk" data-go="p-${SC.hero.id}">Shop ${SC.esc(SC.hero.n)} · ${N(SC.hero.p)}</button>`:\'\'}<button class="bk ol" data-go="c-all">Shop all</button></div></div></section>\n',
  );
  h = rep(
    h,
    "${['resort-dress','shirt-set-men','blazer-men','tiered-midi'].map(id=>card(byId(id))).join('')}",
    "${P.slice(0,4).map(card).join('')||'<p style=\"color:var(--mut)\">New pieces are coming soon.</p>'}",
  );
  h = rep(
    h,
    "${[['women','scarf-set','WOMEN'],['men','blazer-men','MEN'],['accessories','hat-hoops','ACCESSORIES']].map(([c,id,l])=>`<button class=\"tile rv\" data-go=\"c-${c}\"><img src=\"${img(id,1)}\" alt=\"\" loading=\"lazy\"><span>${l} →</span></button>`).join('')}",
    '${SC.cats.length>1?SC.tiles(3).map((t,i)=>`<button class="tile rv" data-go="c-k${i}"><img src="${t.img}" alt="" loading="lazy"><span>${SC.esc(t.c).toUpperCase()} →</span></button>`).join(\'\'):\'\'}',
  );
  h = rep(h, /\n <section class="sec" id="about".*?<\/section><\/div>`;/, "</div>`;");
  // Product page
  h = rep(h, '<div class="z"><img src="${img(p.id)}"', '<div class="z"><img src="${img(p.id+\'~1\')}"');
  h = rep(
    h,
    '<button class="z" data-sl="1" aria-label="Photo 2: detail"><img src="${img(p.id,1)}"',
    '<button class="z" data-sl="1" aria-label="Photo 2"><img src="${img(p.id+\'~1\',1)}"',
  );
  h = rep(h, "'In stock · free alterations'", "'In stock'");
  h = rep(h, '<div class="lb">Size</div>', '<div class="lb">${SC.optLabel(p)}</div>');
  h = rep(h, "'Please choose your size.'", "'Please choose '+SC.optLabel(p).toLowerCase()+'.'");
  h = rep(
    h,
    /<details open><summary>Details<\/summary><p>\$\{p\.d\}<\/p><\/details>.*?<\/details><\/div><\/div><\/section>/,
    "<details open><summary>Details</summary>${p.d}</details><details><summary>Delivery</summary>${SC.zonesHtml()}</details><details><summary>Returns</summary>${SC.returnsHtml()}</details></div></div></section>",
  );
  h = rep(h, "<small>Size ${b.s}</small>", "<small>${b.s}</small>", { all: true });
  h = hashWiring(h, {
    items:
      "bag.map(b=>{const p=byId(b.id);return{id:p.id,n:p.raw.n,p:uP(p,b.s),q:b.q,o:b.s=='One size'?'':b.s,img:img(p.id,1)}})",
  });
  h = choicePrices(h);
  return h;
}
