"use client";

import { CalendarRange } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { useState } from "react";

import { cn } from "@/components/ui/cn";
import { PRESETS } from "@/lib/tz";

/**
 * Date range filter: presets in one row, custom range behind a toggle.
 * Everything below it is computed for the chosen range on the server.
 */
export function PeriodPicker({
  base,
  preset,
  from,
  to,
  keep = {},
  presets = PRESETS.map((p) => p.value),
}: {
  base: string;
  preset: string;
  from: string;
  to: string;
  keep?: Record<string, string>;
  presets?: string[];
}) {
  const [custom, setCustom] = useState(preset === "custom");
  const href = (range: string) => {
    const sp = new URLSearchParams({ ...keep, range });
    return `${base}?${sp}`;
  };
  return (
    <div className="mb-6 flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Date range">
        {PRESETS.filter((p) => presets.includes(p.value)).map((p) => (
          <Link
            key={p.value}
            href={href(p.value)}
            scroll={false}
            aria-current={preset === p.value ? "true" : undefined}
            className={cn(
              "inline-flex h-9 items-center rounded-full border px-3.5 text-sm transition-colors",
              preset === p.value ? "border-ink bg-ink text-paper" : "border-line-strong bg-white text-ink-2 hover:border-ink hover:text-ink",
            )}
          >
            {p.label}
          </Link>
        ))}
        <button
          type="button"
          onClick={() => setCustom((c) => !c)}
          aria-expanded={custom}
          className={cn(
            "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm transition-colors",
            preset === "custom" ? "border-ink bg-ink text-paper" : "border-line-strong bg-white text-ink-2 hover:border-ink hover:text-ink",
          )}
        >
          <CalendarRange className="h-4 w-4" aria-hidden="true" /> Custom
        </button>
      </div>
      {custom && (
        <Form action={base} scroll={false} className="flex flex-wrap items-end gap-2 rounded-lg border border-line bg-white p-3">
          {Object.entries(keep).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          <input type="hidden" name="range" value="custom" />
          <label className="flex flex-col gap-1 text-xs text-muted">
            From
            <input type="date" name="from" defaultValue={from} required className="h-10 rounded-md border border-line-strong bg-white px-3 text-sm text-ink" />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            To
            <input type="date" name="to" defaultValue={to} required className="h-10 rounded-md border border-line-strong bg-white px-3 text-sm text-ink" />
          </label>
          <button type="submit" className="h-10 rounded-full bg-ink px-5 text-sm font-medium text-paper hover:bg-ink-2">
            Apply
          </button>
        </Form>
      )}
    </div>
  );
}
