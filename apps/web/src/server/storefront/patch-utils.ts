/** Replaces exactly what the template contains, and fails loudly if the template has changed. */
export function rep(
  html: string,
  from: string | RegExp,
  to: string,
  opts: { all?: boolean; optional?: boolean } = {},
): string {
  if (typeof from === "string") {
    const n = html.split(from).length - 1;
    if (!n) {
      if (opts.optional) return html;
      throw new Error(`Template patch not found: ${from.slice(0, 80)}`);
    }
    return opts.all ? html.split(from).join(to) : html.replace(from, () => to);
  }
  if (!from.test(html)) {
    if (opts.optional) return html;
    throw new Error(`Template patch not found: ${from}`);
  }
  from.lastIndex = 0;
  return html.replace(from, () => to);
}

/** Swaps the template's sample product list for the store's real products. */
export function replaceProducts(html: string, js: string): string {
  const a = html.indexOf("const P=[");
  if (a < 0) throw new Error("Template product list not found");
  const b = html.indexOf("];", a);
  return `${html.slice(0, a)}const P=${js};${html.slice(b + 2)}`;
}

/**
 * Size-picker templates (Atelier, Boutique, Resort, Streetwear) price everything from `p.price`.
 * This makes the product page, bag and totals add the chosen option's extra cost, the same way
 * the server does.
 */
export function choicePrices(html: string): string {
  let h = html;
  h = rep(
    h,
    "const sub=()=>bag.reduce((a,b)=>a+byId(b.id).price*b.q,0);",
    "const sub=()=>bag.reduce((a,b)=>a+uP(byId(b.id),b.s)*b.q,0);",
  );
  h = rep(h, "p.price*sel.q", "uP(p,sel.s)*sel.q", { all: true });
  h = rep(h, "p.price*b.q", "uP(p,b.s)*b.q", { all: true });
  h = rep(h, "const P=", "const uP=(p,s)=>p.raw?SC.unit(p.raw,s||'',[]):p.price;\nconst P=");
  return h;
}
