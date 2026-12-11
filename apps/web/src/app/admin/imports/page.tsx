import { cn } from "@sabicart/ui";
import { adminImports } from "@/server/imports";
import { Box, Kpi, PageTitle, td, th } from "../ui";

const SRC: Record<string, string> = { SHEET: "Spreadsheet", SHOPIFY: "Shopify CSV", WOO: "WooCommerce CSV" };
const ST: Record<string, [string, string]> = {
  DONE: ["Completed", "bg-emerald/15 text-emerald-800"],
  PARTIAL: ["Some not imported", "bg-amber-100 text-amber-900"],
  FAILED: ["Nothing imported", "bg-red-100 text-red-800"],
  RUNNING: ["Didn't finish", "bg-slate-100 text-slate-700"],
  UNDONE: ["Undone by seller", "bg-slate-100 text-slate-700"],
};
/** Seller-facing reasons, reworded for admins. */
const adm = (w: string) =>
  w
    .replace("You skipped it", "Skipped by the seller")
    .replace("(you chose skip)", "(seller chose skip)")
    .replace("your plan", "the plan")
    .replace("your file", "the file");

export default async function ImportsAdmin({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const { f = "all" } = await searchParams;
  const all = await adminImports(200);
  const since = Date.now() - 86_400_000;
  const today = all.filter((j) => j.createdAt.getTime() > since);
  const list = f === "all" ? all : all.filter((j) => j.status === f);
  return (
    <>
      <PageTitle>Imports</PageTitle>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Kpi navy label="Imports in the last 24 hours" value={today.length} />
        <Kpi label="Completed" value={all.filter((j) => j.status === "DONE").length} />
        <Kpi label="Some not imported" value={all.filter((j) => j.status === "PARTIAL").length} />
        <Kpi
          label="Nothing imported"
          value={all.filter((j) => j.status === "FAILED").length}
          sub="Seller may need help"
        />
      </div>
      <nav className="mb-3 flex flex-wrap gap-2" aria-label="Filter imports">
        {[
          ["all", "All"],
          ["DONE", "Completed"],
          ["PARTIAL", "Some not imported"],
          ["FAILED", "Nothing imported"],
          ["UNDONE", "Undone"],
        ].map(([k, l]) => (
          <a
            key={k}
            href={k === "all" ? "/admin/imports" : `/admin/imports?f=${k}`}
            aria-current={f === k}
            className="rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-semibold aria-[current=true]:border-navy aria-[current=true]:bg-navy aria-[current=true]:text-white"
          >
            {l}
          </a>
        ))}
      </nav>
      <Box flush>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr>
                <th className={th}>Store</th>
                <th className={th}>Products</th>
                <th className={th}>Photos</th>
                <th className={th}>Status</th>
                <th className={th}>Not imported</th>
                <th className={th}>When</th>
              </tr>
            </thead>
            <tbody>
              {list.map((j) => {
                const left = (j.notImported as { n: string; why: string; f?: boolean }[]) ?? [];
                const reasons = [...new Set(left.map((x) => adm(x.why)))];
                const [label, cls] = ST[j.status] ?? [j.status, "bg-slate-100"];
                return (
                  <tr key={j.id}>
                    <td className={td}>
                      <a href={`/admin/stores/${j.store.id}`} className="font-bold hover:underline">
                        {j.store.name}
                      </a>
                      <small className="block text-muted">{SRC[j.source] ?? j.source}</small>
                    </td>
                    <td className={td}>
                      {j.added} added{j.updated ? ` · ${j.updated} updated` : ""}
                      <small className="block text-muted">
                        of {j.products} in {j.rows} rows{j.hidden ? ` · ${j.hidden} hidden` : ""}
                      </small>
                    </td>
                    <td className={td}>
                      {j.photosTotal ? `${j.photosDone} of ${j.photosTotal}` : "–"}
                      {j.photosFailed ? (
                        <small className="block text-red-700">{j.photosFailed} failed</small>
                      ) : null}
                    </td>
                    <td className={td}>
                      <span
                        className={cn("whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold", cls)}
                      >
                        {label}
                      </span>
                    </td>
                    <td className={td}>
                      {left.length ? (
                        <details>
                          <summary className="cursor-pointer">
                            {j.skipped} skipped · {j.failed} failed
                            <small className="block text-muted">{reasons.slice(0, 2).join("; ")}</small>
                          </summary>
                          <ul className="mt-2 grid gap-1 text-[13px]">
                            {left.slice(0, 25).map((x, i) => (
                              // biome-ignore lint/suspicious/noArrayIndexKey: names can repeat
                              <li key={`${x.n}-${i}`}>
                                <b>{x.n}</b>: {adm(x.why)}
                              </li>
                            ))}
                            {left.length > 25 ? (
                              <li className="text-muted">and {left.length - 25} more</li>
                            ) : null}
                          </ul>
                        </details>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className={cn(td, "whitespace-nowrap")}>
                      {j.createdAt.toLocaleString("en-NG", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                  </tr>
                );
              })}
              {!list.length ? (
                <tr>
                  <td colSpan={6} className={cn(td, "py-10 text-center text-muted")}>
                    No imports yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Box>
      <p className="mt-3 text-sm text-muted">
        Sellers' files aren't kept after an import: only these results. Admins can't import into a seller's
        store.
      </p>
    </>
  );
}
