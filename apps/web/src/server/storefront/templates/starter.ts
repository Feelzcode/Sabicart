import { rep, replaceProducts } from "../patch-utils";

export function starter(h: string): string {
  h = replaceProducts(
    h,
    "SC.products.map(x=>({id:x.id,n:x.n,p:x.p,was:x.was,c:x.c,img:x.img.length?x.img.map(u=>SC.img(u,1200)):[SC.placeholder],new:x.isNew,sum:x.sum,f:x.f,d:x.d,o:SC.oneOpt(x.o)}))",
  );
  h = rep(h, "const N=n=>'₦'+Math.round(n).toLocaleString('en-NG');", "const N=SC.N;");
  h = rep(
    h,
    /const ZONES=\[[^\n]*\];/,
    "const ZONES=SC.store.zones.filter(z=>!z.m||z.m==='FIXED'||z.pickup).map(z=>[z.n,z.pickup?0:z.fee]);",
  );
  h = rep(h, "const CATS=[...new Set(P.map(p=>p.c))];", "const CATS=SC.cats;");
  // Header, top bar and footer
  h = rep(
    h,
    '<span class="mono">KE</span><b>KEMI ESSENTIALS</b>',
    '<span class="mono">%%INITIALS%%</span><b>%%NAME_UP%%</b>',
  );
  h = rep(h, '<button data-goc="new">New arrivals</button><button data-goc="bundles">Bundles</button>', "");
  h = rep(h, "<p>Curated everyday pieces · Fast nationwide delivery</p>", "<p>%%DESC%%</p>", { all: true });
  h = rep(h, /<div class="trust">[^\n]*<\/div>/, '<div class="trust">%%PERKS%%</div>');
  h = rep(h, /<footer><p>[^<]*<\/p>/, "<footer><p>%%FOOT%%</p>");
  // Collection tabs: only show New Arrivals when there are new products.
  h = rep(
    h,
    "[['all','All'],['new','New Arrivals'],['best','Bestsellers'],['bundles','Bundles']]",
    "[['all','All'],...(P.some(p=>p.new)&&P.length>4?[['new','New Arrivals']]:[])]",
  );
  h = rep(h, "<i></i>${CATS.map", "${CATS.length>1?'<i></i>':''}${(CATS.length>1?CATS:[]).map");
  h = rep(
    h,
    '<div class="grid">${L.length?',
    '<div class="grid">${!P.length?\'<div class="empty">New products are coming soon.</div>\':L.length?',
  );
  // Product page
  h = rep(h, "<button data-home>Kemi Essentials</button>", "<button data-home>%%NAME%%</button>");
  h = rep(h, "Buy now with Paystack · ${N(p.p*s.q)}", "Buy now · ${N(p.p*s.q)}");
  h = rep(
    h,
    "${acc('d','Description &amp; details',`<p>${esc(p.d)}</p><ul>",
    "${acc('d','Description &amp; details',`${p.d?`<p>${esc(p.d).replace(/\\n/g,'<br>')}</p>`:''}<ul>",
  );
  h = rep(
    h,
    /\$\{acc\('t','Delivery &amp; dispatch timeline'.*?\$\{acc\('r','Return policy'.*?,s,'7 days'\)\}/,
    "${ZONES.length?acc('t','Delivery &amp; pickup',`<ul>${ZONES.map(z=>`<li>${esc(z[0])}: ${z[1]?N(z[1]):'Free'}</li>`).join('')}</ul>${SC.store.freeMin!=null?`<p>Free delivery on orders over ${N(SC.store.freeMin)}.</p>`:''}`,s):''}${SC.store.returns?acc('r','Returns',`<p>${esc(SC.store.returns)}</p>`,s):''}",
  );
  // Real checkout, product links and deep links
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
  // Prices include the chosen option's extra cost, the same way the server works them out.
  h = rep(
    h,
    "function item(p){const s=qs[p.id];return {id:p.id,n:p.n,p:p.p,",
    "function item(p){const s=qs[p.id];return {id:p.id,n:p.n,p:uP(p,s.o),",
  );
  h = rep(h, "${N(p.p*s.q)}", "${N(uP(p,s.o)*s.q)}", { all: true });
  h = rep(
    h,
    "const P=",
    "const uP=(p,o)=>{const r=SC.byId(p.id);return r?SC.unit(r,o||'',[]):p.p};\nconst P=",
  );
  return h;
}
