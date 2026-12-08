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
