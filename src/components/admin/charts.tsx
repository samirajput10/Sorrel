"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";

import { cn } from "@/components/ui/cn";
import { money, moneyShort, num } from "@/lib/admin-format";

/** Formats are named (not functions) so Server Components can pass them. */
export type ChartFormat = "money" | "moneyShort" | "number" | "sold";
const FORMATS: Record<ChartFormat, (v: number) => string> = {
  money,
  moneyShort,
  number: num,
  sold: (v) => `${num(v)} sold`,
};

/*
 * Chart palette (validated with the dataviz palette validator against the
 * white card surface: lightness band, chroma floor, CVD separation ΔE 18,
 * normal-vision ΔE 26.8, contrast ≥ 3:1).
 *   series 1 #2b7fa8 — the period being reported
 *   series 2 #d9732f — the comparison period
 * Text always uses the ink tokens, never the series colours.
 */
const S1 = "#2b7fa8";
const S2 = "#d9732f";
const GRID = "#ece8e1";

export interface ColumnPoint {
  key: string;
  /** Short axis label. */
  label: string;
  /** Long label for tooltips and the table. */
  fullLabel: string;
  value: number;
  compare?: number;
}

function niceStep(max: number, ticks = 4): number {
  if (max <= 0) return 1;
  const raw = max / ticks;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * pow;
}

function useWidth<T extends HTMLElement>(initial: number) {
  const ref = useRef<T>(null);
  const [w, setW] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Rounded data-end (4px), square at the baseline. */
function barPath(x: number, y: number, w: number, h: number) {
  if (h <= 0) return "";
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

/**
 * Column chart for one measure over time, with an optional comparison
 * period drawn as a line. Hover or arrow keys show a tooltip with both
 * values; "Show table" exposes every value without hovering.
 */
export function ColumnChart({
  points,
  format: formatName,
  axisFormat,
  seriesLabel,
  compareLabel,
  height = 240,
  caption,
}: {
  points: ColumnPoint[];
  format: ChartFormat;
  axisFormat?: ChartFormat;
  seriesLabel: string;
  compareLabel?: string;
  height?: number;
  caption: string;
}) {
  const [wrapRef, width] = useWidth<HTMLDivElement>(720);
  const [active, setActive] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const tableId = useId();
  const hasCompare = !!compareLabel && points.some((p) => p.compare !== undefined);

  const m = { top: 12, right: 8, bottom: 26, left: 56 };
  const innerW = width - m.left - m.right;
  const innerH = height - m.top - m.bottom;
  const max = Math.max(0, ...points.map((p) => Math.max(p.value, p.compare ?? 0)));
  const min = Math.min(0, ...points.map((p) => Math.min(p.value, p.compare ?? 0)));
  const step = niceStep(Math.max(max, 1));
  const top = Math.max(step, Math.ceil(max / step) * step);
  const bottom = min < 0 ? Math.floor(min / step) * step : 0;
  const y = (v: number) => m.top + innerH - ((v - bottom) / (top - bottom)) * innerH;
  const band = innerW / Math.max(1, points.length);
  const barW = Math.max(1, Math.min(24, band - 2));
  const ticks: number[] = [];
  for (let v = bottom; v <= top + 1e-9; v += step) ticks.push(v);
  const labelEvery = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(innerW / 64))));
  const format = FORMATS[formatName];
  const fmtAxis = FORMATS[axisFormat ?? formatName];

  const line = hasCompare
    ? points
        .map((p, i) => (p.compare === undefined ? null : `${i === 0 ? "M" : "L"}${m.left + band * i + band / 2},${y(p.compare)}`))
        .filter(Boolean)
        .join(" ")
        .replace(/^L/, "M")
    : "";

  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (!points.length) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const d = e.key === "ArrowRight" ? 1 : -1;
      setActive((a) => Math.min(points.length - 1, Math.max(0, (a ?? (d > 0 ? -1 : points.length)) + d)));
    } else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(points.length - 1);
    else if (e.key === "Escape") setActive(null);
  };

  const p = active !== null ? points[active] : null;
  const tipLeft = active !== null ? Math.min(Math.max(m.left + band * active + band / 2, 90), width - 90) : 0;
  const total = points.reduce((s, x) => s + x.value, 0);

  return (
    <figure className="m-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {hasCompare ? (
          <ul className="flex flex-wrap gap-4 text-xs text-ink-2" aria-label="Legend">
            <li className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: S1 }} aria-hidden="true" />
              {seriesLabel}
            </li>
            <li className="flex items-center gap-1.5">
              <span className="h-0.5 w-3.5 rounded-full" style={{ background: S2 }} aria-hidden="true" />
              {compareLabel}
            </li>
          </ul>
        ) : (
          <span />
        )}
        <button type="button" onClick={() => setTable((t) => !t)} aria-expanded={table} aria-controls={tableId} className="text-xs font-medium text-ink-2 underline-offset-4 hover:underline">
          {table ? "Show chart" : "Show table"}
        </button>
      </div>

      <div ref={wrapRef} className={cn("relative", table && "hidden")}>
        <svg
          width={width}
          height={height}
          role="img"
          tabIndex={0}
          aria-label={`${caption}. ${points.length} points, total ${format(total)}. Use the left and right arrow keys to read values.`}
          onKeyDown={onKey}
          onBlur={() => setActive(null)}
          onPointerLeave={() => setActive(null)}
          className="block rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={m.left} x2={width - m.right} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#cbc4b8" : GRID} strokeWidth={1} shapeRendering="crispEdges" />
              <text x={m.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted text-[11px] tabular-nums">
                {fmtAxis(t)}
              </text>
            </g>
          ))}
          {points.map((pt, i) => {
            const x = m.left + band * i + (band - barW) / 2;
            const y0 = y(Math.max(0, pt.value));
            const h = Math.abs(y(pt.value) - y(0));
            return (
              <g key={pt.key}>
                {pt.value >= 0 ? (
                  <path d={barPath(x, y0, barW, h)} fill={S1} opacity={active === null || active === i ? 1 : 0.55} />
                ) : (
                  <rect x={x} y={y(0)} width={barW} height={h} fill={S1} opacity={0.55} />
                )}
                {i % labelEvery === 0 && (
                  <text x={m.left + band * i + band / 2} y={height - 8} textAnchor="middle" className="fill-muted text-[11px]">
                    {pt.label}
                  </text>
                )}
              </g>
            );
          })}
          {hasCompare && (
            <>
              <path d={line} fill="none" stroke={S2} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {active !== null && points[active].compare !== undefined && (
                <circle cx={m.left + band * active + band / 2} cy={y(points[active].compare!)} r={4.5} fill={S2} stroke="#fff" strokeWidth={2} />
              )}
            </>
          )}
          {active !== null && (
            <line x1={m.left + band * active + band / 2} x2={m.left + band * active + band / 2} y1={m.top} y2={m.top + innerH} stroke="#9d968b" strokeWidth={1} pointerEvents="none" />
          )}
          {/* Hit targets: the whole band, bigger than the mark. */}
          {points.map((pt, i) => (
            <rect key={pt.key} x={m.left + band * i} y={m.top} width={band} height={innerH} fill="transparent" onPointerEnter={() => setActive(i)} onPointerMove={() => active !== i && setActive(i)} />
          ))}
        </svg>
        {p && (
          <div
            role="status"
            className="pointer-events-none absolute top-0 z-10 min-w-40 -translate-x-1/2 rounded-md border border-line bg-white px-3 py-2 text-xs shadow-pop"
            style={{ left: tipLeft }}
          >
            <p className="mb-1 text-muted">{p.fullLabel}</p>
            <p className="flex items-center gap-2">
              <span className="h-0.5 w-3 rounded-full" style={{ background: S1 }} aria-hidden="true" />
              <span className="font-semibold tabular-nums text-ink">{format(p.value)}</span>
              <span className="text-muted">{seriesLabel}</span>
            </p>
            {hasCompare && p.compare !== undefined && (
              <p className="mt-0.5 flex items-center gap-2">
                <span className="h-0.5 w-3 rounded-full" style={{ background: S2 }} aria-hidden="true" />
                <span className="font-semibold tabular-nums text-ink">{format(p.compare)}</span>
                <span className="text-muted">{compareLabel}</span>
              </p>
            )}
          </div>
        )}
      </div>

      <div id={tableId} hidden={!table} className="max-h-80 overflow-auto">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="text-xs text-muted">
              <th className="border-b border-line py-2 font-medium">Period</th>
              <th className="border-b border-line py-2 text-right font-medium">{seriesLabel}</th>
              {hasCompare && <th className="border-b border-line py-2 text-right font-medium">{compareLabel}</th>}
            </tr>
          </thead>
          <tbody>
            {points.map((pt) => (
              <tr key={pt.key}>
                <td className="border-b border-line py-1.5">{pt.fullLabel}</td>
                <td className="border-b border-line py-1.5 text-right tabular-nums">{format(pt.value)}</td>
                {hasCompare && <td className="border-b border-line py-1.5 text-right tabular-nums">{pt.compare === undefined ? "—" : format(pt.compare)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <figcaption className="sr-only">{caption}</figcaption>
    </figure>
  );
}

export interface BarRow {
  key: string;
  label: string;
  value: number;
  /** Extra detail shown on hover/focus and in the table. */
  detail?: string;
  href?: string;
}

/** Ranked horizontal bars, one colour, value at the bar tip. */
export function BarList({ rows, format: formatName, caption, empty = "No data for this period." }: { rows: BarRow[]; format: ChartFormat; caption: string; empty?: string }) {
  const format = FORMATS[formatName];
  const [active, setActive] = useState<string | null>(null);
  const max = useMemo(() => Math.max(0, ...rows.map((r) => r.value)), [rows]);
  if (!rows.length || max === 0) return <p className="py-8 text-center text-sm text-muted">{empty}</p>;
  return (
    <figure className="m-0">
      <figcaption className="sr-only">{caption}</figcaption>
      <ul className="space-y-3">
        {rows.map((r) => {
          const w = (r.value / max) * 100;
          const Label = r.href ? "a" : "span";
          return (
            <li
              key={r.key}
              className="relative"
              onPointerEnter={() => setActive(r.key)}
              onPointerLeave={() => setActive((a) => (a === r.key ? null : a))}
            >
              <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                <Label
                  {...(r.href ? { href: r.href } : {})}
                  tabIndex={r.href ? undefined : 0}
                  onFocus={() => setActive(r.key)}
                  onBlur={() => setActive(null)}
                  className={cn("min-w-0 truncate text-ink-2 outline-offset-2", r.href && "hover:text-ink hover:underline underline-offset-4")}
                >
                  {r.label}
                </Label>
                <span className="shrink-0 font-medium tabular-nums">{format(r.value)}</span>
              </div>
              <div className="h-2 rounded-full bg-paper-2" aria-hidden="true">
                <div
                  className="h-2 rounded-full transition-opacity"
                  style={{ width: `${Math.max(w, 1)}%`, background: S1, opacity: active === null || active === r.key ? 1 : 0.55 }}
                />
              </div>
              {r.detail && (
                <p className={cn("mt-1 text-xs text-muted", active === r.key ? "block" : "sr-only")} role={active === r.key ? "status" : undefined}>
                  {r.detail}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </figure>
  );
}
