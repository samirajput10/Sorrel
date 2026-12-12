import "server-only";

import { slugify, variantKey } from "@/lib/catalog/helpers";
import type { ColorOption, ProductImageRecord, ProductStatus, SizeOption } from "@/lib/catalog/types";
import { col, DuplicateError, escapeRegex, type CategoryRecord, type Filter, type ProductRecord } from "@/lib/server/db";
import { secureId } from "@/lib/server/ids";

import { changeStock, removeVariant, setStock, variantKeysOf, variantRows } from "./inventory";
import { releaseMedia } from "./media";

const products = () => col<ProductRecord>("products");

export const DEFAULT_COLOR: ColorOption = { id: "default", name: "Default", hex: "#D9D4CB" };

// --------------------------------------------------------------- validation

export interface ProductInput {
  name: string;
  slug: string;
  tagline: string;
  description: string;
  highlights: string[];
  materials: string;
  dimensions: string;
  care: string;
  /** Selling price in cents. */
  price: number;
  /** Regular price in cents when on sale. */
  compareAtPrice?: number;
  category: string;
  brand: string;
  sku: string;
  status: ProductStatus;
  featured: boolean;
  tags: string[];
  colors: ColorOption[];
  sizes: SizeOption[];
  images: ProductImageRecord[];
  /** Per variant key: the new level and the level the editor started from. */
  stock: Record<string, { level: number; base?: number }>;
  lowStockThreshold: number;
}

export type FieldErrors = Partial<Record<string, string>>;

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, (m) => (m.includes("\n") ? m : " ")).slice(0, max) : "");
const line = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Parse a decimal money string ("49", "49.5", "1,299.00") into cents. */
export function toCents(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return Math.round(v * 100);
  if (typeof v !== "string") return null;
  const s = v.replace(/[,\s$]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

function int(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isInteger(n) ? n : null;
}

const HEX = /^#[0-9a-fA-F]{6}$/;
const MEDIA_URL = /^\/(media|images)\/[A-Za-z0-9._/-]+$/;

export function parseProductInput(raw: unknown, validCategories: Set<string>): { ok: true; value: ProductInput } | { ok: false; errors: FieldErrors } {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const errors: FieldErrors = {};

  const name = line(r.name, 120);
  if (name.length < 2) errors.name = "Enter a product name.";
  const slug = slugify(line(r.slug, 80) || name);
  if (!slug) errors.slug = "Use letters and numbers in the URL handle.";
  const description = str(r.description, 5000);
  if (description.length < 10) errors.description = "Write a description of at least 10 characters.";

  const regular = toCents(r.regularPrice);
  const sale = r.salePrice === "" || r.salePrice == null ? null : toCents(r.salePrice);
  if (regular == null || regular <= 0) errors.regularPrice = "Enter a price, e.g. 48 or 48.50.";
  else if (regular > 10_000_000) errors.regularPrice = "That price looks too high.";
  if (r.salePrice !== "" && r.salePrice != null && sale == null) errors.salePrice = "Enter a valid sale price or leave it empty.";
  if (sale != null && regular != null && sale >= regular) errors.salePrice = "The sale price must be lower than the regular price.";
  if (sale != null && sale <= 0) errors.salePrice = "The sale price must be more than zero.";

  const category = line(r.category, 80);
  if (!validCategories.has(category)) errors.category = "Choose a category.";
  const status: ProductStatus = r.status === "draft" ? "draft" : "active";
  const sku = line(r.sku, 40).toUpperCase();
  if (sku && !/^[A-Z0-9][A-Z0-9._-]*$/.test(sku)) errors.sku = "Use letters, numbers, dots, dashes or underscores.";

  const tags = [...new Set((Array.isArray(r.tags) ? r.tags : String(r.tags ?? "").split(",")).map((t) => slugify(String(t), 30)).filter(Boolean))].slice(0, 20);

  // Variants
  const colors: ColorOption[] = [];
  const rawColors = Array.isArray(r.colors) ? r.colors.slice(0, 24) : [];
  for (const [i, c] of rawColors.entries()) {
    const o = (c ?? {}) as Record<string, unknown>;
    const cname = line(o.name, 40);
    if (!cname) {
      errors[`colors.${i}`] = "Name every colour.";
      continue;
    }
    const id = slugify(line(o.id, 40), 40) || slugify(cname, 40) || `c${i + 1}`;
    const hex = HEX.test(String(o.hex)) ? String(o.hex).toUpperCase() : "#D9D4CB";
    if (colors.some((x) => x.id === id || x.name.toLowerCase() === cname.toLowerCase())) {
      errors[`colors.${i}`] = "Colour names must be unique.";
      continue;
    }
    colors.push({ id, name: cname, hex });
  }
  if (!colors.length) colors.push(DEFAULT_COLOR);

  const sizes: SizeOption[] = [];
  const rawSizes = Array.isArray(r.sizes) ? r.sizes.slice(0, 24) : [];
  for (const [i, s] of rawSizes.entries()) {
    const o = (s ?? {}) as Record<string, unknown>;
    const sname = line(o.name, 40);
    if (!sname) {
      errors[`sizes.${i}`] = "Name every size.";
      continue;
    }
    const id = slugify(line(o.id, 40), 40) || slugify(sname, 40) || `s${i + 1}`;
    const delta = o.priceDelta === "" || o.priceDelta == null ? 0 : toCents(String(o.priceDelta).replace(/^\+/, ""));
    if (delta == null) {
      errors[`sizes.${i}`] = "Enter the extra cost as a number, e.g. 12 or 0.";
      continue;
    }
    if (sizes.some((x) => x.id === id || x.name.toLowerCase() === sname.toLowerCase())) {
      errors[`sizes.${i}`] = "Size names must be unique.";
      continue;
    }
    sizes.push({ id, name: sname, priceDelta: delta, ...(line(o.note, 60) ? { note: line(o.note, 60) } : {}) });
  }

  // Stock per variant
  const rawStock = (r.stock && typeof r.stock === "object" ? r.stock : {}) as Record<string, { level?: unknown; base?: unknown }>;
  const stock: ProductInput["stock"] = {};
  for (const key of variantKeysOf({ colors, sizes })) {
    const entry = rawStock[key] ?? {};
    const level = entry.level === "" || entry.level == null ? 0 : int(entry.level);
    if (level == null || level < 0 || level > 1_000_000) {
      errors[`stock.${key}`] = "Stock must be a whole number of 0 or more.";
      continue;
    }
    const base = int(entry.base);
    stock[key] = { level, ...(base != null && base >= 0 ? { base } : {}) };
  }

  // Images (already uploaded; only URLs and metadata are stored)
  const images: ProductImageRecord[] = [];
  const colorIds = new Set(colors.map((c) => c.id));
  for (const img of (Array.isArray(r.images) ? r.images : []).slice(0, 24)) {
    const o = (img ?? {}) as Record<string, unknown>;
    const url = String(o.url ?? "");
    if (!MEDIA_URL.test(url) || url.includes("..")) continue;
    const colorId = line(o.colorId, 40);
    images.push({
      id: line(o.id, 40) || secureId(10),
      url,
      alt: line(o.alt, 200) || name,
      ...(colorId && colorIds.has(colorId) ? { colorId } : {}),
      ...(int(o.width) ? { width: int(o.width)! } : {}),
      ...(int(o.height) ? { height: int(o.height)! } : {}),
    });
  }
  if (status === "active" && !images.length) errors.images = "Add at least one image before publishing (or save as a draft).";

  const threshold = int(r.lowStockThreshold);
  if (threshold == null || threshold < 0 || threshold > 10_000) errors.lowStockThreshold = "Enter a whole number, e.g. 5.";

  if (Object.keys(errors).length) return { ok: false, errors };

  return {
    ok: true,
    value: {
      name,
      slug,
      tagline: line(r.tagline, 160),
      description,
      highlights: String(r.highlights ?? "")
        .split("\n")
        .map((h) => line(h, 200))
        .filter(Boolean)
        .slice(0, 10),
      materials: line(r.materials, 300),
      dimensions: line(r.dimensions, 300),
      care: line(r.care, 500),
      price: sale ?? regular!,
      compareAtPrice: sale != null ? regular! : undefined,
      category,
      brand: line(r.brand, 60) || "Sorrel",
      sku,
      status,
      featured: r.featured === true || r.featured === "on" || r.featured === "true",
      tags,
      colors,
      sizes,
      images,
      stock,
      lowStockThreshold: threshold!,
    },
  };
}

// ------------------------------------------------------------------ reading

export function getProductById(id: string) {
  return products().findOne({ id });
}

export type ProductSort = "newest" | "oldest" | "name" | "price-asc" | "price-desc" | "stock-asc" | "stock-desc";
export type Availability = "in" | "low" | "out";

export interface AdminProductQuery {
  q?: string;
  category?: string;
  status?: ProductStatus;
  availability?: Availability;
  featured?: boolean;
  sort?: ProductSort;
  page?: number;
  perPage?: number;
}

const SORTS: Record<ProductSort, Record<string, 1 | -1>> = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  name: { name: 1 },
  "price-asc": { price: 1 },
  "price-desc": { price: -1 },
  "stock-asc": { totalStock: 1, name: 1 },
  "stock-desc": { totalStock: -1, name: 1 },
};

export async function adminListProducts(q: AdminProductQuery) {
  const filter: Filter = {};
  if (q.q) {
    const re = { $regex: escapeRegex(q.q.trim().slice(0, 100)), $options: "i" };
    filter.$or = [{ name: re }, { sku: re }, { slug: re }, { brand: re }, { tags: re }];
  }
  if (q.category) filter.category = q.category;
  if (q.status) filter.status = q.status;
  if (q.featured) filter.featured = true;
  if (q.availability === "out") filter.totalStock = { $lte: 0 };
  else if (q.availability === "in") filter.totalStock = { $gt: 0 };
  else if (q.availability === "low") {
    // A product is low when any variant is at or under its threshold but it still has stock.
    const rows = await variantRows();
    const ids = [...new Set(rows.filter((r) => r.level !== "ok").map((r) => r.productId))];
    filter.id = { $in: ids };
    filter.totalStock = { $gt: 0 };
  }
  const perPage = q.perPage ?? 20;
  const total = await products().count(filter);
  const pageCount = Math.max(1, Math.ceil(total / perPage));
  const page = Math.min(Math.max(1, q.page ?? 1), pageCount);
  const items = await products().find(filter, {
    sort: SORTS[q.sort ?? "newest"],
    skip: (page - 1) * perPage,
    limit: perPage,
  });
  return { items, total, page, pageCount, perPage };
}

export function countProducts(filter: Filter = {}) {
  return products().count(filter);
}

// ------------------------------------------------------------------ writing

async function uniqueSlug(base: string, selfId?: string): Promise<string> {
  for (let i = 1; i < 50; i++) {
    const slug = i === 1 ? base : `${base}-${i}`;
    const hit = await products().findOne({ slug }, { projection: { id: 1 } });
    if (!hit || hit.id === selfId) return slug;
  }
  return `${base}-${secureId(4).toLowerCase()}`;
}

async function generateSku(category: string): Promise<string> {
  const prefix = (category.replace(/[^a-z]/gi, "").slice(0, 3) || "GEN").toUpperCase();
  for (let i = 0; i < 20; i++) {
    const sku = `SR-${prefix}-${String(Math.floor(1000 + Math.random() * 9000))}`;
    if (!(await products().findOne({ sku }, { projection: { id: 1 } }))) return sku;
  }
  return `SR-${prefix}-${secureId(6).toUpperCase()}`;
}

export type SaveResult = { ok: true; product: ProductRecord } | { ok: false; errors: FieldErrors; message?: string };

function duplicate(err: unknown): SaveResult | null {
  if (err instanceof DuplicateError) {
    if (err.field === "sku") return { ok: false, errors: { sku: "Another product already uses this SKU." } };
    if (err.field === "slug") return { ok: false, errors: { slug: "Another product already uses this URL handle." } };
  }
  return null;
}

function fieldsOf(input: ProductInput) {
  const rest: Omit<ProductInput, "stock"> & { stock?: unknown } = { ...input };
  delete rest.stock;
  return { ...rest, sizes: input.sizes.length ? input.sizes : undefined, compareAtPrice: input.compareAtPrice };
}

export async function createProduct(input: ProductInput, by: string): Promise<SaveResult> {
  const now = new Date().toISOString();
  const slug = await uniqueSlug(input.slug);
  const sku = input.sku || (await generateSku(input.category));
  const fields = fieldsOf(input);
  const product: ProductRecord = {
    ...fields,
    id: `p_${secureId(12)}`,
    slug,
    sku,
    rating: 0,
    reviewCount: 0,
    popularity: 0,
    createdAt: now,
    updatedAt: now,
    stock: {},
    totalStock: 0,
  };
  if (!product.compareAtPrice) delete product.compareAtPrice;
  if (!product.sizes) delete product.sizes;
  try {
    await products().insertOne(product);
  } catch (err) {
    const d = duplicate(err);
    if (d) return d;
    throw err;
  }
  for (const [key, { level }] of Object.entries(input.stock)) {
    if (level > 0) await setStock(product.id, key, level, { reason: "initial", by });
    else await products().updateOne({ id: product.id }, { $set: { [`stock.${key}`]: 0 } });
  }
  return { ok: true, product: (await getProductById(product.id))! };
}

export async function updateProduct(id: string, input: ProductInput, by: string): Promise<SaveResult> {
  const current = await getProductById(id);
  if (!current) return { ok: false, errors: {}, message: "This product no longer exists." };
  const slug = input.slug === current.slug ? current.slug : await uniqueSlug(input.slug, id);
  const sku = input.sku || current.sku || (await generateSku(input.category));
  const fields = fieldsOf(input);
  const set: Record<string, unknown> = { ...fields, slug, sku, updatedAt: new Date().toISOString() };
  const unset: Record<string, ""> = {};
  for (const k of ["compareAtPrice", "sizes"] as const) {
    if (set[k] === undefined) {
      delete set[k];
      unset[k] = "";
    }
  }
  try {
    await products().updateOne({ id }, { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}) });
  } catch (err) {
    const d = duplicate(err);
    if (d) return d;
    throw err;
  }

  // Stock: apply the editor's change as a delta so orders placed while the
  // form was open are not overwritten.
  const ctx = { reason: "adjustment" as const, by, note: "Edited on the product page" };
  const warnings: string[] = [];
  for (const [key, { level, base }] of Object.entries(input.stock)) {
    const before = current.stock[key];
    if (before === undefined || base === undefined) {
      if (level !== (before ?? 0) || before === undefined) await setStock(id, key, level, { ...ctx, reason: before === undefined ? "initial" : "adjustment" });
      continue;
    }
    const delta = level - base;
    if (delta === 0) continue;
    const res = await changeStock(id, key, delta, ctx);
    if (res === null) warnings.push(key);
  }
  const keep = new Set(Object.keys(input.stock));
  for (const key of Object.keys(current.stock)) {
    if (!keep.has(key)) await removeVariant(id, key, { reason: "correction", by, note: "Variant removed" });
  }

  // Images removed from the product can be deleted if nothing else uses them.
  const kept = new Set(input.images.map((i) => i.url));
  await releaseMedia(current.images.map((i) => i.url).filter((u) => !kept.has(u)));

  if (warnings.length) {
    return {
      ok: false,
      errors: Object.fromEntries(warnings.map((k) => [`stock.${k}`, "Stock changed while you were editing. Check the new level and try again."])),
      message: "Saved, but some stock levels changed while you were editing and were not reduced.",
    };
  }
  return { ok: true, product: (await getProductById(id))! };
}

export async function deleteProducts(ids: string[]): Promise<number> {
  const list = await products().find({ id: { $in: ids } }, { projection: { id: 1, images: 1 } });
  const n = await products().deleteMany({ id: { $in: ids } });
  await releaseMedia(list.flatMap((p) => p.images.map((i) => i.url)));
  return n;
}

export async function setProductsStatus(ids: string[], status: ProductStatus): Promise<number> {
  if (status === "active") {
    // Products without images cannot be published.
    return products().updateMany({ id: { $in: ids }, "images.0": { $exists: true } }, { $set: { status, updatedAt: new Date().toISOString() } });
  }
  return products().updateMany({ id: { $in: ids } }, { $set: { status, updatedAt: new Date().toISOString() } });
}

export function setProductsFeatured(ids: string[], featured: boolean) {
  return products().updateMany({ id: { $in: ids } }, { $set: { featured, updatedAt: new Date().toISOString() } });
}

/** After an order: bump best-seller ranking. */
export async function recordSales(lines: { productId: string; quantity: number }[]) {
  for (const l of lines) await products().updateOne({ id: l.productId }, { $inc: { popularity: l.quantity } });
}

export function categorySlugs(cats: Pick<CategoryRecord, "slug">[]): Set<string> {
  return new Set(cats.map((c) => c.slug));
}

export { variantKey };
