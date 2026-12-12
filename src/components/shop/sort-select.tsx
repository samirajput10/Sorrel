"use client";

import type { ProductQuery, SortKey } from "@/lib/catalog/types";

import { useListingNav } from "./listing-shell";
import { SORT_OPTIONS_CLIENT } from "./sort-options";
import { shopUrl } from "./url";

export function SortSelect({ basePath, query }: { basePath: string; query: ProductQuery }) {
  const { navigate } = useListingNav();
  return (
    <label className="hidden items-center gap-2 text-sm lg:flex">
      <span className="text-muted">Sort by</span>
      <select
        value={query.sort ?? "featured"}
        onChange={(e) => navigate(shopUrl(basePath, query, { sort: e.target.value as SortKey }))}
        className="h-10 cursor-pointer appearance-none rounded-full border border-line-strong bg-transparent bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%2212%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%231c1b19%22 stroke-width=%222%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[right_0.9rem_center] bg-no-repeat pl-4 pr-9 font-medium hover:border-ink focus:border-ink focus:outline-none"
      >
        {SORT_OPTIONS_CLIENT.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
