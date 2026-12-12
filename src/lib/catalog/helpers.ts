/**
 * Pure catalogue helpers, safe to import from client and server code. Data
 * access lives in lib/catalog/index.ts (server only).
 */
import type { Product, ProductImage, ProductQuery, ProductQueryResult, ProductSummary, SortKey } from "./types";

export const PER_PAGE = 12;

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "best-selling", label: "Best selling" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "rating", label: "Top rated" },
];

/** URL- and key-safe identifier: lowercase letters, digits and hyphens. */
export function slugify(s: string, max = 80): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max)
    .replace(/-+$/g, "");
}

// ------------------------------------------------------------------ variants

export function variantKey(colorId: string, sizeId?: string | null): string {
  return sizeId ? `${colorId}/${sizeId}` : colorId;
}

export function variantLabel(p: Pick<Product, "colors" | "sizes">, key: string): string {
  const [colorId, sizeId] = key.split("/");
  const color = p.colors?.find((c) => c.id === colorId)?.name ?? colorId;
  const size = sizeId ? (p.sizes?.find((s) => s.id === sizeId)?.name ?? sizeId) : undefined;
  return size ? `${color} / ${size}` : color;
}

export function variantStock(product: Product, colorId: string, sizeId?: string | null): number {
  return product.stock[variantKey(colorId, sizeId)] ?? 0;
}

export function totalStock(product: Product): number {
  return Object.values(product.stock).reduce((a, b) => a + Math.max(0, b), 0);
}

export function isInStock(product: Product): boolean {
  return totalStock(product) > 0;
}

export function variantPrice(product: Product, sizeId?: string | null): number {
  const size = product.sizes?.find((s) => s.id === sizeId);
  return product.price + (size?.priceDelta ?? 0);
}

/** First color/size combination that is in stock (falls back to the first). */
export function defaultVariant(product: Product): { colorId: string; sizeId: string | null } {
  for (const c of product.colors) {
    if (product.sizes?.length) {
      for (const s of product.sizes) if (variantStock(product, c.id, s.id) > 0) return { colorId: c.id, sizeId: s.id };
    } else if (variantStock(product, c.id) > 0) {
      return { colorId: c.id, sizeId: null };
    }
  }
  return { colorId: product.colors[0].id, sizeId: product.sizes?.[0]?.id ?? null };
}

/** A product with a single unnamed colour shows no colour picker. */
export function hasColorChoice(product: Pick<Product, "colors">): boolean {
  return product.colors.length > 1 || (product.colors.length === 1 && product.colors[0].id !== "default");
}

export function isOnSale(product: Pick<Product, "price" | "compareAtPrice">): boolean {
  return !!product.compareAtPrice && product.compareAtPrice > product.price;
}

export function discountPercent(product: Pick<Product, "price" | "compareAtPrice">): number {
  if (!product.compareAtPrice) return 0;
  return Math.round((1 - product.price / product.compareAtPrice) * 100);
}

export function isNew(product: Pick<Product, "tags">): boolean {
  return product.tags.includes("new");
}

// -------------------------------------------------------------------- images

const PLACEHOLDER = "/images/placeholder.svg";

export function primaryImage(product: Pick<Product, "images" | "name">, colorId?: string): ProductImage {
  const img = (colorId && product.images.find((i) => i.colorId === colorId)) || product.images[0];
  return img ? { src: img.url, alt: img.alt || product.name } : { src: PLACEHOLDER, alt: product.name };
}

/** A second, different image for hover states, if the product has one. */
export function secondaryImage(product: Pick<Product, "images" | "name">): ProductImage | null {
  const first = product.images[0];
  const second = product.images.find((i) => i !== first && !i.colorId) ?? product.images[1];
  return second ? { src: second.url, alt: second.alt || product.name } : null;
}

/** Gallery for a colourway: its own images first, then shared images. */
export function productImages(product: Product, colorId: string): ProductImage[] {
  const own = product.images.filter((i) => i.colorId === colorId);
  const shared = product.images.filter((i) => !i.colorId);
  const list = [...own, ...shared];
  if (!list.length && product.images.length) list.push(product.images[0]);
  if (!list.length) return [{ src: PLACEHOLDER, alt: product.name }];
  return list.map((i) => ({ src: i.url, alt: i.alt || product.name }));
}

export function toSummary(p: Product, categoryName: string): ProductSummary {
  return {
    slug: p.slug,
    name: p.name,
    category: p.category,
    categoryName,
    price: p.price,
    compareAtPrice: p.compareAtPrice,
    rating: p.rating,
    reviewCount: p.reviewCount,
    image: primaryImage(p).src,
    colorCount: p.colors.length,
    tags: p.tags,
  };
}

// --------------------------------------------------------------------- search

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s]/g, " ");
}

const indexCache = new WeakMap<Product, { name: string; body: string }>();

function searchIndex(p: Product, categoryName: string) {
  let idx = indexCache.get(p);
  if (!idx) {
    idx = {
      name: normalize(p.name),
      body: normalize(
        [p.tagline, categoryName, p.brand, p.sku, p.materials, p.colors.map((c) => c.name).join(" "), p.tags.join(" "), p.description].join(" "),
      ),
    };
    indexCache.set(p, idx);
  }
  return idx;
}

/** Relevance score for a free-text query; 0 means no match. */
export function searchScore(product: Product, q: string, categoryName = ""): number {
  const terms = normalize(q).split(/\s+/).filter(Boolean);
  if (!terms.length) return 1;
  const idx = searchIndex(product, categoryName);
  let score = 0;
  for (const t of terms) {
    const stem = t.length > 3 && t.endsWith("s") ? t.slice(0, -1) : t;
    if (idx.name.includes(stem)) score += idx.name.startsWith(stem) ? 6 : 4;
    else if (idx.body.includes(stem)) score += 1;
    else return 0;
  }
  return score;
}

// ---------------------------------------------------------------- listing

function compare(sort: SortKey) {
  switch (sort) {
    case "best-selling":
      return (a: Product, b: Product) => b.popularity - a.popularity;
    case "newest":
      return (a: Product, b: Product) => Date.parse(b.createdAt) - Date.parse(a.createdAt);
    case "price-asc":
      return (a: Product, b: Product) => a.price - b.price;
    case "price-desc":
      return (a: Product, b: Product) => b.price - a.price;
    case "rating":
      return (a: Product, b: Product) => b.rating - a.rating || b.reviewCount - a.reviewCount;
    default: {
      // Featured: editor picks first, then a blend of sales and rating.
      const w = (p: Product) => (p.featured ? 1000 : 0) + p.popularity * 0.5 + p.rating * 40;
      return (a: Product, b: Product) => w(b) - w(a);
    }
  }
}

export function filterProducts(products: Product[], query: ProductQuery, categoryName: (slug: string) => string): ProductQueryResult {
  const perPage = query.perPage ?? PER_PAGE;
  const q = query.q?.trim();
  let list = products.filter((p) => {
    if (query.category && p.category !== query.category) return false;
    if (query.minPrice != null && p.price < query.minPrice * 100) return false;
    if (query.maxPrice != null && p.price > query.maxPrice * 100) return false;
    if (query.inStock && !isInStock(p)) return false;
    if (query.onSale && !isOnSale(p)) return false;
    return true;
  });

  if (q) {
    const scored = list.map((p) => [p, searchScore(p, q, categoryName(p.category))] as const).filter(([, s]) => s > 0);
    list = scored.map(([p]) => p);
    if (!query.sort || query.sort === "featured") {
      const scoreOf = new Map(scored);
      list.sort((a, b) => (scoreOf.get(b) ?? 0) - (scoreOf.get(a) ?? 0) || b.popularity - a.popularity);
    } else {
      list.sort(compare(query.sort));
    }
  } else {
    list.sort(compare(query.sort ?? "featured"));
  }

  const total = list.length;
  const pageCount = Math.max(1, Math.ceil(total / perPage));
  const page = Math.min(Math.max(1, query.page ?? 1), pageCount);
  return { items: list.slice((page - 1) * perPage, page * perPage), total, page, pageCount, perPage };
}

const SORT_KEYS = new Set<SortKey>(SORT_OPTIONS.map((o) => o.value));

/** Parse and sanitise URL search params into a ProductQuery. */
export function parseQuery(sp: Record<string, string | string[] | undefined>, isCategory: (slug: string) => boolean): ProductQuery {
  const one = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v)?.slice(0, 100);
  };
  const num = (k: string) => {
    const v = one(k);
    if (v == null || v === "") return undefined;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : undefined;
  };
  const sort = one("sort") as SortKey | undefined;
  const category = one("category");
  return {
    q: one("q")?.trim() || undefined,
    category: category && isCategory(category) ? category : undefined,
    minPrice: num("min"),
    maxPrice: num("max"),
    inStock: one("stock") === "1" || undefined,
    onSale: one("sale") === "1" || undefined,
    sort: sort && SORT_KEYS.has(sort) ? sort : undefined,
    page: num("page") || undefined,
  };
}
