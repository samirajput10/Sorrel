import type { ProductQuery } from "@/lib/catalog/types";

/** Serialize a listing query to a URL, dropping defaults so URLs stay clean. */
export function shopUrl(basePath: string, q: ProductQuery, patch: Partial<ProductQuery> = {}): string {
  const next = { ...q, ...patch };
  // Any filter change resets pagination unless the page is set explicitly.
  if (!("page" in patch)) next.page = undefined;
  const sp = new URLSearchParams();
  if (next.q) sp.set("q", next.q);
  if (next.category && basePath === "/shop") sp.set("category", next.category);
  if (next.minPrice != null) sp.set("min", String(next.minPrice));
  if (next.maxPrice != null) sp.set("max", String(next.maxPrice));
  if (next.inStock) sp.set("stock", "1");
  if (next.onSale) sp.set("sale", "1");
  if (next.sort && next.sort !== "featured") sp.set("sort", next.sort);
  if (next.page && next.page > 1) sp.set("page", String(next.page));
  const s = sp.toString();
  return s ? `${basePath}?${s}` : basePath;
}
