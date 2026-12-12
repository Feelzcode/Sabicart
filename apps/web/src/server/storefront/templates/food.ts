import { rep } from "../patch-utils";

/** Mama Tòkunbọ̀ (Warm Food): menu grouped by category, dish sheet with choices, sticky cart bar. */
export function food(h: string): string {
  const a = h.indexOf("const M=[");
  const end = h.indexOf("\nconst G=", a);
  if (a < 0 || end < 0) throw new Error("Food menu not found");
  h = `${h.slice(0, a)}const CK={};SC.cats.forEach((c,i)=>CK[c]='k'+i);\nconst M=SC.products.map(x=>({g:CK[x.c],id:x.id,name:SC.esc(x.n),price:x.p,tags:x.was?[['pop','Sale']]:x.isNew&&SC.products.length>4?[['pop','New']]:[],d:SC.esc(x.sum||x.d),full:SC.descHtml(x,true),prep:'',opts:x.o.map(g=>({t:SC.esc(g.t),r:1,o:g.v.map((v,j)=>[SC.esc(v),g.a?g.a[j]:0])})),raw:x}));${h.slice(end)}`;
  h = rep(h, "const N=n=>'₦'+n.toLocaleString('en-NG');", "const N=SC.N;");
  h = rep(
    h,
    /const G=\{[^\n]*\};/,
    "const G=Object.fromEntries(SC.cats.map((c,i)=>['k'+i,[SC.esc(c),'']]));",
  );
  h = rep(
    h,
    /const ZONES=\[[^\n]*\];/,
    "const ZONES=SC.store.zones.filter(z=>!z.pickup&&(!z.m||z.m==='FIXED')).map(z=>[z.n,z.fee]);",
  );
  h = rep(h, "const img=(id,sm)=>`", "const img=(id,sm)=>SC.pic(id,sm)||`");
  h = rep(h, "'mt-cart'", "'sc-cart-'+SC.store.slug", { all: true });
  // Opening hours come later from the store's settings; hide the sample "open now" badge.
  h = rep(
    h,
    "document.getElementById('open').classList.toggle('shut',!isOpen);document.getElementById('openT').textContent=isOpen?'Open now · 35–50 min':'Closed · pre-order for tomorrow';",
    "document.getElementById('open').style.display='none';",
  );
  // Header, footer
  h = rep(
    h,
    '<a class="logo" href="#home">Mama Tòkunbọ̀<small>Kitchen · Surulere, Lagos</small></a>',
    '<a class="logo" href="#home">%%NAME%%<small>%%DESC%%</small></a>',
  );
  h = rep(
    h,
    /<footer><div class="wrap"><b>Mama Tòkunbọ̀ Kitchen<\/b> · [^<]*<br>/,
    '<footer><div class="wrap"><b>%%NAME%%</b> · %%FOOT%%<br>',
  );
  // Hero
  h = rep(
    h,
    /<section class="hero"><div class="wrap"><div><h1>.*?<\/div><\/div><\/section>/s,
    '<section class="hero"><div class="wrap"><div><h1>%%NAME%%</h1>${SC.store.desc?`<p>${SC.esc(SC.store.desc)}</p>`:\'\'}<div style="display:flex;gap:10px;flex-wrap:wrap">${SC.cats.length?`<a class="btn" href="#g-k0">Order now</a>`:\'\'}${SC.hero?`<button class="btn g" data-open="${SC.hero.id}">${SC.esc(SC.hero.n)}</button>`:\'\'}</div>${SC.perks.length?`<div class="facts">${SC.perks.map(x=>`<span>${SC.esc(x)}</span>`).join(\'\')}</div>`:\'\'}</div>\n <div class="hr"><div class="plate"><img src="${SC.hero?img(SC.hero.id):\'/templates/food/img/jollof.webp\'}" alt=""></div>${SC.hero?`<div class="pt" style="right:-2%;bottom:10%"><b>${N(SC.hero.p)}</b>${SC.esc(SC.hero.n)}</div>`:\'\'}</div></div></section>',
  );
  h = rep(
    h,
    '<p class="mnone" id="mnone" hidden>',
    '${M.length?\'\':\'<p style="color:var(--mut);padding:30px 0">The menu is coming soon.</p>\'}<p class="mnone" id="mnone" hidden>',
  );
  h = rep(h, "<span>⏱ ${m.prep}</span>", "${m.prep?`<span>⏱ ${m.prep}</span>`:''}");
  h = rep(h, "<span>⏱ Ready in ${m.prep}</span>", "${m.prep?`<span>⏱ Ready in ${m.prep}</span>`:''}");
  h = rep(h, "<h2>${m.name}</h2><p>${m.d}</p>", "<h2>${m.name}</h2>${m.full}");
  h = rep(
    h,
    '${sub()<20000?`<p style="color:var(--mut);font-size:13.5px;margin:4px 0 0">Add ${N(20000-sub())} more for free delivery.</p>`:`<p style="color:var(--ok);font-size:13.5px;margin:4px 0 0">You get free delivery 🎉</p>`}',
    '${SC.store.freeMin==null?\'\':sub()<SC.store.freeMin?`<p style="color:var(--mut);font-size:13.5px;margin:4px 0 0">Add ${N(SC.store.freeMin-sub())} more for free delivery.</p>`:`<p style="color:var(--ok);font-size:13.5px;margin:4px 0 0">You get free delivery 🎉</p>`}',
  );
  // Real checkout, dish links
  h = rep(
    h,
    "function checkout(){",
    "function checkout(){if(!cart.length){location.hash='home';return}SC.checkout(cart.map(c=>{const m=byId(c.id);return{id:m.id,n:m.raw.n,p:c.unit,q:c.q,o:c.desc,img:img(m.id,1)}}),()=>{cart=[];save();location.hash='home'},()=>history.back())}\nfunction _sampleCheckout(){",
  );
  h = rep(h, "function openDish(id){", "function openDish(id){SC.track(id);");
  h = rep(h, "function closeAll(){", "function closeAll(){SC.track(null);");
  h = rep(
    h,
    "window.addEventListener('hashchange',route);route();",
    "window.addEventListener('hashchange',route);route();if(SC.open)openDish(SC.open);",
  );
  return h;
}
