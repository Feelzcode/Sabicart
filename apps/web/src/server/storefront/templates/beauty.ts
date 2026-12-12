import { rep, replaceProducts } from "../patch-utils";
import { hashWiring } from "./hash";

/** Dàn Beauty (Rose Beauty): split hero, shelf with filters and search, option chips with defaults. */
export function beauty(h: string): string {
  h = replaceProducts(
    h,
    "(()=>{const CK={};SC.cats.forEach((c,i)=>CK[c]='k'+i);return SC.products.map(x=>({id:x.id,name:SC.esc(x.n),sub:SC.esc(x.sum),cat:CK[x.c],price:x.p,skins:[],bd:x.was?'Sale':x.isNew&&SC.products.length>4?'New':'',opts:Object.fromEntries(x.o.map(g=>[SC.esc(g.t),g.v.map((v,j)=>[SC.esc(v),g.a?g.a[j]:0])])),d:SC.descHtml(x,true),raw:x}))})()",
  );
  h = rep(h, "const N=n=>'₦'+n.toLocaleString('en-NG');", "const N=SC.N;");
  h = rep(
    h,
    /const CATS=\{[^\n]*\};/,
    "const CATS=Object.fromEntries(SC.cats.map((c,i)=>['k'+i,SC.esc(c)]));\n{const ck=Object.entries(CATS);document.querySelector('nav.m').innerHTML=(ck.length>1?ck:[]).slice(0,5).map(([k,v])=>`<a href=\"#c-${k}\">${v}</a>`).join('');document.getElementById('mnav').innerHTML='<a href=\"#shop\">Shop all &amp; search</a>'+(ck.length>1?ck:[]).map(([k,v])=>`<a href=\"#c-${k}\">${v}</a>`).join('')}",
  );
  h = rep(
    h,
    /const AREAS=\[[^\n]*\];/,
    "const AREAS=SC.store.zones.filter(z=>!z.m||z.m==='FIXED'||z.pickup).map(z=>[z.n,z.pickup?0:z.fee]);",
  );
  h = rep(h, "const pic=(p,sm)=>`", "const pic=(p,sm)=>SC.pic(p.id,sm)||`");
  h = rep(h, "'dan-bag'", "'sc-bag-'+SC.store.slug", { all: true });
  // Header, nav, footer
  h = rep(h, /<div class="ann">[^<]*<\/div>/, '<div class="ann">%%PERKS%%</div>');
  h = rep(h, '<a class="logo" href="#home">Dàn Beauty</a>', '<a class="logo" href="#home">%%NAME%%</a>');
  h = rep(h, /<nav class="m" aria-label="Main">.*?<\/nav>/, '<nav class="m" aria-label="Main"></nav>');
  h = rep(
    h,
    /<nav class="mnav" id="mnav" aria-label="Mobile">.*?<\/nav>/,
    '<nav class="mnav" id="mnav" aria-label="Mobile"></nav>',
  );
  h = rep(
    h,
    /<footer><div class="wrap"><b>Dàn Beauty<\/b> · [^<]*<br>/,
    '<footer><div class="wrap"><b>%%NAME%%</b> · %%FOOT%%<br>',
  );
  // Home: the store's own hero, then the shelf. The skin finder and routine builder are sample features.
  h = rep(
    h,
    /<section class="hero"><div><h1>.*?<\/section>\n <section class="sec" style="padding-top:0" id="finder">.*?<\/section>\n/s,
    '<section class="hero"><div><h1>%%NAME%%</h1>${SC.store.desc?`<p>${SC.esc(SC.store.desc)}</p>`:\'\'}<div style="display:flex;gap:10px;flex-wrap:wrap">${SC.hero?`<button class="bt" data-go="p-${SC.hero.id}">Shop ${SC.esc(SC.hero.n)} · ${N(SC.hero.p)}</button>`:\'\'}<button class="bt o" data-go="shop">Shop all</button></div></div>\n <div class="hi"><div class="main"><img src="${SC.hero?pic(SC.hero):\'/templates/beauty/img/model.webp\'}" alt=""></div>${P[1]&&P[1].raw.img.length?`<div class="mini"><img src="${pic(P[1],1)}" alt=""></div>`:\'\'}</div></section>\n',
  );
  h = rep(
    h,
    "<h2>On the shelf</h2><p>Everything we make and stock.</p>",
    "<h2>Shop</h2><p>Filter by category or search everything.</p>",
  );
  h = rep(
    h,
    /\n <section class="sec" style="padding-top:0"><div class="rout" id="routine">\$\{routine\(\)\}<\/div><\/section><\/div>`;/,
    "</div>`;",
  );
  h = rep(
    h,
    "if(h=='routine'||h=='finder'){home();setTimeout(()=>document.getElementById(h).scrollIntoView({behavior:'smooth'}),60);return}",
    "",
  );
  h = rep(
    h,
    "${[['all','All'],...Object.entries(CATS)].map(",
    "${(SC.cats.length>1?[['all','All'],...Object.entries(CATS)]:[]).map(",
  );
  h = rep(
    h,
    "g.innerHTML=L.length?",
    "g.innerHTML=!P.length?'<p class=\"sfe\">New products are coming soon.</p>':L.length?",
  );
  // Product page
  h = rep(
    h,
    /<div class="how"><h3>How to use<\/h3><p>\$\{p\.how\}<\/p><\/div><div class="acc"><details open><summary>About<\/summary><p>\$\{p\.d\}<\/p><\/details>.*?<\/details><\/div><\/div><\/section>/,
    '<div class="acc"><details open><summary>About</summary>${p.d}</details><details><summary>Delivery</summary>${SC.zonesHtml()}</details><details><summary>Returns</summary>${SC.returnsHtml()}</details></div></div></section>',
  );
  h = rep(h, "<small>${b.v}</small>", "<small>${b.v||''}</small>");
  h = rep(
    h,
    "<p style=\"margin:0 0 12px;font-size:13px;color:var(--mut)\">${s>=25000?'You get free Lagos delivery ✨':'Add '+N(25000-s)+' for free Lagos delivery'}</p>",
    "${SC.store.freeMin==null?'':`<p style=\"margin:0 0 12px;font-size:13px;color:var(--mut)\">${s>=SC.store.freeMin?'You get free delivery ✨':'Add '+N(SC.store.freeMin-s)+' for free delivery'}</p>`}",
  );
  h = hashWiring(h, {
    items: "bag.map(b=>{const p=byId(b.id);return{id:p.id,n:p.raw.n,p:b.price,q:b.q,o:b.v,img:pic(p,1)}})",
  });
  return h;
}
