import { rep } from "../patch-utils";

/**
 * Shared wiring for the hash-routed templates (#home, #p-<id>, #checkout):
 * real checkout, address bar in step with the product, and product links on first load.
 */
export function hashWiring(h: string, o: { items: string; done?: string; empty?: string }): string {
  h = rep(
    h,
    "function checkout(){",
    `function checkout(){if(!bag.length){location.hash='${o.empty ?? "home"}';return}SC.checkout(${o.items},()=>{${o.done ?? "bag=[];save();location.hash='home'"}},()=>history.back())}\nfunction _sampleCheckout(){`,
  );
  const m = h.match(/function route\(\)\{([^\n]*?)const h=location\.hash\.slice\(1\)\|\|'home';/);
  if (!m) throw new Error("Template router not found");
  h = h.replace(
    m[0],
    () =>
      `function route(){${m[1]}const h=location.hash.slice(1)||'home';SC.track(h.startsWith('p-')&&byId(h.slice(2))?h.slice(2):null);`,
  );
  h = rep(
    h,
    "window.addEventListener('hashchange',route);",
    "window.addEventListener('hashchange',route);if(SC.open&&!location.hash)history.replaceState(null,'','#p-'+SC.open);",
  );
  return h;
}
