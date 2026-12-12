"use client";

import { Check, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Sheet } from "@/components/ui/sheet";
import { SORT_OPTIONS_CLIENT } from "./sort-options";
import type { CategorySlug, ProductQuery, SortKey } from "@/lib/catalog/types";

import { useListingNav } from "./listing-shell";
import { shopUrl } from "./url";

export interface FilterProps {
  basePath: string;
  query: ProductQuery;
  categories: { slug: CategorySlug; name: string; count: number }[];
  activeCategory?: CategorySlug;
  total: number;
}

const PRICE_PRESETS = [
  { label: "Under $50", min: undefined, max: 50 },
  { label: "$50 – $100", min: 50, max: 100 },
  { label: "$100 – $250", min: 100, max: 250 },
  { label: "$250 +", min: 250, max: undefined },
];

function FilterPanel({ basePath, query, categories, activeCategory, onDone }: FilterProps & { onDone?: () => void }) {
  const { navigate } = useListingNav();
  const go = (patch: Partial<ProductQuery>) => {
    navigate(shopUrl(basePath, query, patch));
  };
  const [min, setMin] = useState(query.minPrice?.toString() ?? "");
  const [max, setMax] = useState(query.maxPrice?.toString() ?? "");
  const [lastKey, setLastKey] = useState(`${query.minPrice}-${query.maxPrice}`);
  const key = `${query.minPrice}-${query.maxPrice}`;
  if (key !== lastKey) {
    setLastKey(key);
    setMin(query.minPrice?.toString() ?? "");
    setMax(query.maxPrice?.toString() ?? "");
  }
  const toNum = (v: string) => (v.trim() === "" || !Number.isFinite(Number(v)) ? undefined : Math.max(0, Math.round(Number(v))));

  const catHref = (slug?: CategorySlug) => {
    return shopUrl(slug ? `/shop/${slug}` : "/shop", { ...query, category: undefined });
  };

  return (
    <div className="space-y-8">
      <fieldset>
        <legend className="mb-3 text-sm font-medium">Category</legend>
        <ul className="space-y-1 text-sm">
          <li>
            <Link
              href={catHref()}
              onClick={onDone}
              aria-current={!activeCategory ? "page" : undefined}
              className={cn("flex items-center justify-between rounded-sm py-1.5 hover:text-ink", activeCategory ? "text-muted" : "font-medium text-ink")}
            >
              All products
            </Link>
          </li>
          {categories.map((c) => (
            <li key={c.slug}>
              <Link
                href={catHref(c.slug)}
                onClick={onDone}
                aria-current={activeCategory === c.slug ? "page" : undefined}
                className={cn(
                  "flex items-center justify-between rounded-sm py-1.5 hover:text-ink",
                  activeCategory === c.slug ? "font-medium text-ink" : "text-muted",
                )}
              >
                {c.name}
                <span className="text-xs tabular-nums text-muted">{c.count}</span>
              </Link>
            </li>
          ))}
        </ul>
      </fieldset>

      <fieldset>
        <legend className="mb-3 text-sm font-medium">Price</legend>
        <ul className="mb-4 flex flex-wrap gap-2">
          {PRICE_PRESETS.map((p) => {
            const active = query.minPrice === p.min && query.maxPrice === p.max;
            return (
              <li key={p.label}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    go(active ? { minPrice: undefined, maxPrice: undefined } : { minPrice: p.min, maxPrice: p.max });
                    onDone?.();
                  }}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs transition-colors",
                    active ? "border-ink bg-ink text-paper" : "border-line-strong hover:border-ink",
                  )}
                >
                  {p.label}
                </button>
              </li>
            );
          })}
        </ul>
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            let a = toNum(min);
            let b = toNum(max);
            if (a != null && b != null && a > b) [a, b] = [b, a];
            go({ minPrice: a, maxPrice: b });
            onDone?.();
          }}
        >
          <label className="flex-1 text-xs text-muted">
            Min ($)
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={min}
              onChange={(e) => setMin(e.target.value)}
              placeholder="0"
              className="mt-1 h-10 w-full rounded-sm border border-line-strong bg-white px-3 text-sm text-ink focus:border-ink focus:outline-none"
            />
          </label>
          <label className="flex-1 text-xs text-muted">
            Max ($)
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={max}
              onChange={(e) => setMax(e.target.value)}
              placeholder="500"
              className="mt-1 h-10 w-full rounded-sm border border-line-strong bg-white px-3 text-sm text-ink focus:border-ink focus:outline-none"
            />
          </label>
          <Button type="submit" variant="outline" size="sm" className="h-10">
            Apply
          </Button>
        </form>
      </fieldset>

      <fieldset>
        <legend className="mb-3 text-sm font-medium">Availability</legend>
        <div className="space-y-2.5">
          {(
            [
              ["inStock", "In stock only"],
              ["onSale", "On sale"],
            ] as const
          ).map(([k, label]) => {
            const on = !!query[k];
            return (
              <label key={k} className="flex cursor-pointer items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => go({ [k]: on ? undefined : true })}
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className="flex h-5 w-5 items-center justify-center rounded-xs border border-line-strong bg-white peer-checked:border-ink peer-checked:bg-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink"
                >
                  {on && <Check className="h-3.5 w-3.5 text-paper" strokeWidth={2.5} />}
                </span>
                {label}
              </label>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}

export function SidebarFilters(props: FilterProps) {
  return (
    <aside aria-label="Filters" className="hidden lg:block">
      <FilterPanel {...props} />
    </aside>
  );
}

export function MobileFilters(props: FilterProps) {
  const [open, setOpen] = useState(false);
  const { navigate } = useListingNav();
  const activeCount =
    (props.query.minPrice != null || props.query.maxPrice != null ? 1 : 0) + (props.query.inStock ? 1 : 0) + (props.query.onSale ? 1 : 0);
  return (
    <>
      <Button variant="outline" size="sm" className="lg:hidden" onClick={() => setOpen(true)}>
        <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
        Filter{activeCount ? ` (${activeCount})` : ""}
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} side="left" title="Filter & sort" titleId="filters-title">
        <div className="flex-1 overflow-y-auto px-5 py-6">
          <fieldset className="mb-8">
            <legend className="mb-3 text-sm font-medium">Sort by</legend>
            <div className="flex flex-wrap gap-2">
              {SORT_OPTIONS_CLIENT.map((o) => {
                const active = (props.query.sort ?? "featured") === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => navigate(shopUrl(props.basePath, props.query, { sort: o.value as SortKey }))}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs",
                      active ? "border-ink bg-ink text-paper" : "border-line-strong hover:border-ink",
                    )}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <FilterPanel {...props} onDone={undefined} />
        </div>
        <div className="grid grid-cols-[auto_1fr] gap-3 border-t border-line p-4">
          <Button
            variant="outline"
            onClick={() => {
              navigate(props.basePath);
              setOpen(false);
            }}
          >
            Clear all
          </Button>
          <Button onClick={() => setOpen(false)} className="whitespace-nowrap">
            Show {props.total} {props.total === 1 ? "result" : "results"}
          </Button>
        </div>
      </Sheet>
    </>
  );
}
