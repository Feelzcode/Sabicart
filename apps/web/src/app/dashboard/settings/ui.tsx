/** Settings building blocks, matching the preview's .scard / .srow / .f styles. */
export const card = "rounded-2xl border border-line bg-surface p-4 lg:p-5";
export const ob4 =
  "inline-flex h-[42px] flex-none items-center justify-center rounded-xl border-[1.5px] border-line bg-surface px-3.5 text-sm font-bold text-ink transition hover:border-ink";
export const input =
  "h-12 w-full rounded-xl border-[1.5px] border-line bg-canvas px-3.5 text-[15px] text-ink outline-none focus:border-emerald";
export const vok =
  "flex-none rounded-[10px] bg-emerald/12 px-2.5 py-[5px] text-[12.5px] font-bold text-[#047857]";

export function Card({
  title,
  desc,
  children,
  danger,
}: {
  title: string;
  desc?: React.ReactNode;
  children?: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <section className={`${card} ${danger ? "border-[#FCA5A5]" : ""}`}>
      <h3 className={`text-lg font-extrabold ${danger ? "text-[#B91C1C]" : ""}`}>{title}</h3>
      {desc ? <p className="mt-1.5 mb-4 text-sm text-muted">{desc}</p> : null}
      {children}
    </section>
  );
}

export function Row({
  label,
  hint,
  children,
  first,
}: {
  label: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
  first?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between gap-4 py-3.5 max-lg:flex-col max-lg:items-start max-lg:gap-2.5 ${first ? "mt-1.5" : "border-t border-line"}`}
    >
      <div>
        <b className="block text-[14.5px]">{label}</b>
        {hint ? <small className="text-[13px] text-muted">{hint}</small> : null}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2.5 max-lg:justify-start">{children}</div>
    </div>
  );
}

export function F({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-3.5">
      <label htmlFor={htmlFor} className="mb-1.5 block text-[13.5px] font-bold">
        {label}
      </label>
      {children}
      {hint ? <div className="mt-1.5 text-[13px] text-muted">{hint}</div> : null}
    </div>
  );
}
