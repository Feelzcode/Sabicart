// Bundles the API (and the workspace packages it imports) into dist/main.js.
// esbuild doesn't emit decorator metadata, so services are injected with explicit @Inject(Token).
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

await build({
  entryPoints: ["src/main.ts"],
  bundle: true,
  platform: "node",
  target: "node22",
  format: "cjs",
  outfile: "dist/main.js",
  sourcemap: true,
  // Keep Nest's optional peers and native/driver packages out of the bundle.
  packages: "external",
  plugins: [
    {
      name: "bundle-workspace",
      setup(b) {
        // Inline our own TypeScript workspace packages; everything else stays in node_modules.
        b.onResolve({ filter: /^@sabicart\/[a-z-]+$/ }, (args) => ({
          path: resolve(root, "packages", args.path.split("/")[1], "src/index.ts"),
        }));
      },
    },
  ],
  logLevel: "info",
});
