import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import Link from "next/link";

import { ProductGrid } from "@/components/product/product-card";
import { cn } from "@/components/ui/cn";
import { EmptyState } from "@/components/ui/misc";
import { categoryCounts, categoryNames, getCategories, parseQuery, queryProducts, type CategorySlug, type ProductQuery } from "@/lib/catalog";

import { MobileFilters, SidebarFilters } from "./filters";
import { ListingShell, PendingArea } from "./listing-shell";
import { SortSelect } from "./sort-select";
import { shopUrl } from "./url";

type SP = Record<string, string | string[] | undefined>;

/** Search-param-driven product listing. Must render inside <Suspense>. */
export async function Listing({ searchParams, category }: { searchParams: Promise<SP>; category?: CategorySlug }) {
  const sp = await searchParams;
  const parsed = await parseQuery(sp);
  const query: ProductQuery = { ...parsed, category: category ?? parsed.category };
  const basePath = category ? `/shop/${category}` : "/shop";
  const [result, counts, categories, categoryName] = await Promise.all([queryProducts(query), categoryCounts(), getCategories(), categoryNames()]);
  const filterProps = {
    basePath,
    query,
    categories: categories.map((c) => ({ slug: c.slug, name: c.name, count: counts[c.slug] ?? 0 })),
    activeCategory: query.category,
    total: result.total,
  };

  const chips: { label: string; href: string }[] = [];
  if (query.q) chips.push({ label: `“${query.q}”`, href: shopUrl(basePath, query, { q: undefined }) });
  if (!category && query.category) chips.push({ label: categoryName(query.category), href: shopUrl(basePath, query, { category: undefined }) });
  if (query.minPrice != null || query.maxPrice != null) {
    const label =
      query.minPrice != null && query.maxPrice != null
        ? `$${query.minPrice} – $${query.maxPrice}`
        : query.minPrice != null
          ? `$${query.minPrice}+`
          : `Under $${query.maxPrice}`;
    chips.push({ label, href: shopUrl(basePath, query, { minPrice: undefined, maxPrice: undefined }) });
  }
  if (query.inStock) chips.push({ label: "In stock", href: shopUrl(basePath, query, { inStock: undefined }) });
  if (query.onSale) chips.push({ label: "On sale", href: shopUrl(basePath, query, { onSale: undefined }) });

  const from = result.total ? (result.page - 1) * result.perPage + 1 : 0;
  const to = Math.min(result.total, result.page * result.perPage);

  return (
    <ListingShell>
      {query.q && (
        <p className="mb-4 text-lg">
          {result.total ? `${result.total} results for` : "No results for"} <strong className="font-medium">“{query.q}”</strong>
        </p>
      )}
      <div className="grid gap-10 lg:grid-cols-[220px_1fr] xl:grid-cols-[240px_1fr]">
        <SidebarFilters {...filterProps} />
        <div>
          <h2 className="sr-only">Products</h2>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <p className="text-sm text-muted" aria-live="polite">
              {result.total ? `Showing ${from}–${to} of ${result.total} products` : "0 products"}
            </p>
            <div className="flex items-center gap-2">
              <MobileFilters {...filterProps} />
              <SortSelect basePath={basePath} query={query} />
            </div>
          </div>

          {chips.length > 0 && (
            <ul className="mb-6 flex flex-wrap items-center gap-2" aria-label="Active filters">
              {chips.map((c) => (
                <li key={c.label}>
                  <Link
                    href={c.href}
                    scroll={false}
                    className="inline-flex items-center gap-1.5 rounded-full bg-stone px-3 py-1.5 text-xs font-medium hover:bg-line-strong"
                  >
                    {c.label}
                    <X className="h-3 w-3" aria-hidden="true" />
                    <span className="sr-only">Remove filter</span>
                  </Link>
                </li>
              ))}
              <li>
                <Link href={basePath} scroll={false} className="text-xs text-muted underline underline-offset-4 hover:text-ink">
                  Clear all
                </Link>
              </li>
            </ul>
          )}

          <PendingArea>
            {result.total === 0 ? (
              <EmptyState
                icon={<Search className="h-6 w-6" strokeWidth={1.5} />}
                title="Nothing matches those filters"
                action={
                  <Link href={basePath} className="link-underline text-sm font-medium">
                    Clear all filters
                  </Link>
                }
              >
                Try removing a filter, widening the price range or searching for something more general, like “vase” or “lamp”.
              </EmptyState>
            ) : (
              <ProductGrid products={result.items} preloadFirst={2} className="grid grid-cols-2 gap-x-4 gap-y-9 md:grid-cols-3 md:gap-x-6" />
            )}
          </PendingArea>

          {result.pageCount > 1 && <Pagination basePath={basePath} query={query} page={result.page} pageCount={result.pageCount} />}
        </div>
      </div>
    </ListingShell>
  );
}

function Pagination({ basePath, query, page, pageCount }: { basePath: string; query: ProductQuery; page: number; pageCount: number }) {
  const href = (p: number) => shopUrl(basePath, query, { page: p });
  const item = "inline-flex h-10 min-w-10 items-center justify-center rounded-full px-3 text-sm";
  return (
    <nav aria-label="Pagination" className="mt-14 flex items-center justify-center gap-1">
      {page > 1 ? (
        <Link href={href(page - 1)} className={cn(item, "hover:bg-paper-2")} rel="prev">
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only">Previous page</span>
        </Link>
      ) : (
        <span className={cn(item, "opacity-35")} aria-hidden="true">
          <ChevronLeft className="h-4 w-4" />
        </span>
      )}
      {Array.from({ length: pageCount }, (_, i) => i + 1).map((p) => (
        <Link
          key={p}
          href={href(p)}
          aria-current={p === page ? "page" : undefined}
          className={cn(item, p === page ? "bg-ink text-paper" : "hover:bg-paper-2")}
        >
          <span className="sr-only">Page </span>
          {p}
        </Link>
      ))}
      {page < pageCount ? (
        <Link href={href(page + 1)} className={cn(item, "hover:bg-paper-2")} rel="next">
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only">Next page</span>
        </Link>
      ) : (
        <span className={cn(item, "opacity-35")} aria-hidden="true">
          <ChevronRight className="h-4 w-4" />
        </span>
      )}
    </nav>
  );
}
