"use client";

import { useEffect, useRef, useState } from "react";

/** "Sales this week" area chart, drawn like the preview's. */
export function SalesChart({ days, fmt }: { days: [string, number, string][]; fmt?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = 230;
  const max = Math.max(...days.map((d) => d[1]));
  const step = max <= 0 ? 1 : 10 ** Math.floor(Math.log10(max));
  const top = max <= 0 ? 3000 : Math.ceil((max * 1.12) / step) * step;
  const L = w < 520 ? 8 : 56;
  const R = 8;
  const TP = 10;
  const B = 26;
  const x = (i: number) => L + ((w - L - R) * i) / (days.length - 1);
  const y = (v: number) => TP + (H - TP - B) * (1 - v / top);
  let path = "";
  days.forEach(([, v], i) => {
    if (!i) path = `M${x(0)},${y(v)}`;
    else {
      const cx = (x(i - 1) + x(i)) / 2;
      path += ` C${cx},${y(days[i - 1]?.[1] ?? 0)} ${cx},${y(v)} ${x(i)},${y(v)}`;
    }
  });
  const last = days.length - 1;
  const lastDay = days[last];
  const grid = [0, 1, 2, 3].map((k) => (top / 3) * k);
  const short = (v: number) =>
    `${fmt ?? ""}${v >= 1e6 ? `${+(v / 1e6).toFixed(1)}m` : v >= 1e3 ? `${Math.round(v / 1e3)}k` : Math.round(v)}`;
  return (
    <div ref={ref} className="relative h-[230px]">
      {w ? (
        <svg
          width={w}
          height={H}
          className="absolute inset-0 overflow-visible"
          role="img"
          aria-label="Sales this week"
        >
          <defs>
            <linearGradient id="ga" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#10B981" stopOpacity=".35" />
              <stop offset="1" stopColor="#10B981" stopOpacity="0" />
            </linearGradient>
          </defs>
          {grid.map((v) => (
            <g key={v}>
              <line x1={L} x2={w - R} y1={y(v)} y2={y(v)} stroke="var(--color-line)" />
              {w < 520 ? null : (
                <text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--color-muted)">
                  {short(v)}
                </text>
              )}
            </g>
          ))}
          <path d={`${path} L${x(last)},${y(0)} L${x(0)},${y(0)}Z`} fill="url(#ga)" />
          <path d={path} fill="none" stroke="#10B981" strokeWidth="2.5" />
          {days.map(([d], i) => (
            <text
              key={d + String(i)}
              x={x(i)}
              y={H - 6}
              textAnchor="middle"
              fontSize="11"
              fill="var(--color-muted)"
            >
              {d}
            </text>
          ))}
          {lastDay ? (
            <>
              <circle
                cx={x(last)}
                cy={y(lastDay[1])}
                r="5"
                fill="#10B981"
                stroke="var(--color-surface)"
                strokeWidth="2"
              />
              <text
                x={x(last) - 8}
                y={y(lastDay[1]) - 12}
                textAnchor="end"
                fontSize="12"
                fontWeight="700"
                fill="var(--color-ink)"
              >
                {lastDay[2]}
              </text>
            </>
          ) : null}
        </svg>
      ) : null}
    </div>
  );
}
