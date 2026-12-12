import { rep } from "../patch-utils";

/**
 * Pro templates read the store's own data (window.SC) directly, so there's nothing to rewrite:
 * only the demo store and the second copy of the checkout runtime are removed (the real one is
 * already in the page head).
 */
export function pro(html: string): string {
  return rep(html, /<script src="[^"]+" data-demo><\/script>/g, "", { all: true });
}
