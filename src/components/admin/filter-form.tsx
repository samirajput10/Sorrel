"use client";

import { Search, X } from "lucide-react";
import Form from "next/form";
import { useRef, type ReactNode } from "react";

import { cn } from "@/components/ui/cn";

/**
 * GET form for list filters: works without JavaScript; with it, Next's <Form>
 * navigates client-side, selects apply immediately and search applies as
 * you type (debounced). Changing any filter returns to page 1.
 */
export function FilterForm({ action, children, className }: { action: string; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const timer = useRef<number | undefined>(undefined);
  return (
    <Form
      ref={ref}
      action={action}
      replace
      scroll={false}
      className={cn("flex flex-wrap items-end gap-2", className)}
      onChange={(e) => {
        const t = e.target as unknown as HTMLInputElement;
        window.clearTimeout(timer.current);
        if (t.type === "search" || t.type === "text") {
          timer.current = window.setTimeout(() => ref.current?.requestSubmit(), 450);
        } else {
          ref.current?.requestSubmit();
        }
      }}
    >
      {children}
      <noscript>
        <button type="submit" className="h-10 rounded-full bg-ink px-4 text-sm text-paper">
          Apply
        </button>
      </noscript>
    </Form>
  );
}

const control = "h-10 rounded-md border border-line-strong bg-white px-3 text-sm text-ink focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/10";

export function SearchField({ name = "q", defaultValue, placeholder, label }: { name?: string; defaultValue?: string; placeholder: string; label: string }) {
  return (
    <label className="relative min-w-[200px] flex-1 sm:max-w-xs">
      <span className="sr-only">{label}</span>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
      <input type="search" name={name} defaultValue={defaultValue} placeholder={placeholder} className={cn(control, "w-full pl-9")} autoComplete="off" />
    </label>
  );
}

export function SelectField({
  name,
  label,
  defaultValue,
  options,
  hideLabel,
}: {
  name: string;
  label: string;
  defaultValue?: string;
  options: { value: string; label: string }[];
  hideLabel?: boolean;
}) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted">
      <span className={hideLabel ? "sr-only" : undefined}>{label}</span>
      <select name={name} defaultValue={defaultValue ?? ""} className={cn(control, "pr-8")}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function DateField({ name, label, defaultValue }: { name: string; label: string; defaultValue?: string }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted">
      <span>{label}</span>
      <input type="date" name={name} defaultValue={defaultValue} className={control} />
    </label>
  );
}

export function ClearFilters({ href, show }: { href: string; show: boolean }) {
  if (!show) return null;
  return (
    <a href={href} className="inline-flex h-10 items-center gap-1 rounded-full px-3 text-sm text-muted hover:bg-paper-2 hover:text-ink">
      <X className="h-4 w-4" aria-hidden="true" /> Clear
    </a>
  );
}
