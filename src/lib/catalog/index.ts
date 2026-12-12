import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { ensureReady } from "@/lib/server/data/seed";
import { col, type CategoryRecord, type ProductRecord } from "@/lib/server/db";

import { filterProducts, parseQuery as parseQueryWith, toSummary } from "./helpers";
import type { Category, Product, ProductQuery, ProductQueryResult, ProductSummary } from "./types";

export * from "./helpers";
export * from "./types";

/**
 * The storefront catalogue: active products and all categories, read from
 * the database and cached under the "catalog" tag. Admin changes and orders
 * (which move stock) invalidate the tag, so shoppers see updates on their
 * next request while pages stay static in between.
 */
export const CATALOG_TAG = "catalog";

interface Catalog {
  products: Product[];
  categories: Category[];
}

export async function getCatalog(): Promise<Catalog> {
  "use cache";
  cacheTag(CATALOG_TAG);
  // Admin edits call updateTag(CATALOG_TAG) for an immediate refresh. Tag
  // invalidations live in server memory, so a time-based refresh is kept as a
  // backstop: after a restart, or with several server instances, pages
  // catch up within a minute instead of serving build-time data.
  cacheLife({ stale: 300, revalidate: 60, expire: 86400 });
  await ensureReady();
  const [products, categories] = await Promise.all([
    col<ProductRecord>("products").find({ status: "active" }),
    col<CategoryRecord>("categories").find({}, { sort: { sortOrder: 1, name: 1 } }),
  ]);
  return {
    products,
    categories: categories.map(({ slug, name, blurb, description, image }) => ({ slug, name, blurb, description, image })),
  };
}

export async function getCategories(): Promise<Category[]> {
  return (await getCatalog()).categories;
}

export async function getAllProducts(): Promise<Product[]> {
  return (await getCatalog()).products;
}

export async function getProduct(slug: string): Promise<Product | undefined> {
  return (await getCatalog()).products.find((p) => p.slug === slug);
}

export async function getCategory(slug: string): Promise<Category | undefined> {
  return (await getCatalog()).categories.find((c) => c.slug === slug);
}

/** Name lookup for category slugs (falls back to the slug). */
export async function categoryNames(): Promise<(slug: string) => string> {
  const map = new Map((await getCategories()).map((c) => [c.slug, c.name]));
  return (slug: string) => map.get(slug) ?? slug;
}

export async function categoryCounts(): Promise<Record<string, number>> {
  const { products, categories } = await getCatalog();
  const out: Record<string, number> = Object.fromEntries(categories.map((c) => [c.slug, 0]));
  for (const p of products) out[p.category] = (out[p.category] ?? 0) + 1;
  return out;
}

export async function getBestsellers(limit = 8): Promise<Product[]> {
  return [...(await getAllProducts())].sort((a, b) => b.popularity - a.popularity).slice(0, limit);
}

export async function getNewArrivals(limit = 8): Promise<Product[]> {
  return [...(await getAllProducts())].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, limit);
}

export async function getRelated(product: Product, limit = 4): Promise<Product[]> {
  const products = await getAllProducts();
  const byPop = (a: Product, b: Product) => b.popularity - a.popularity;
  const same = products.filter((p) => p.category === product.category && p.slug !== product.slug).sort(byPop);
  const others = products.filter((p) => p.category !== product.category).sort(byPop);
  return [...same, ...others].slice(0, limit);
}

export async function queryProducts(query: ProductQuery): Promise<ProductQueryResult> {
  const [products, name] = await Promise.all([getAllProducts(), categoryNames()]);
  return filterProducts(products, query, name);
}

export async function parseQuery(sp: Record<string, string | string[] | undefined>): Promise<ProductQuery> {
  const slugs = new Set((await getCategories()).map((c) => c.slug));
  return parseQueryWith(sp, (s) => slugs.has(s));
}

export async function productSummaries(): Promise<ProductSummary[]> {
  const [products, name] = await Promise.all([getAllProducts(), categoryNames()]);
  return products.map((p) => toSummary(p, name(p.category)));
}
