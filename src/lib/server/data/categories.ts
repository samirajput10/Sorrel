import "server-only";

import { slugify } from "@/lib/catalog/helpers";
import { col, DuplicateError, type CategoryRecord, type ProductRecord } from "@/lib/server/db";
import { secureId } from "@/lib/server/ids";

import { releaseMedia } from "./media";

const categories = () => col<CategoryRecord>("categories");
const products = () => col<ProductRecord>("products");

export interface CategoryInput {
  name: string;
  slug: string;
  blurb: string;
  description: string;
  image: string;
}

export type CategoryErrors = Partial<Record<keyof CategoryInput, string>>;

const line = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

export function parseCategoryInput(raw: Record<string, unknown>): { ok: true; value: CategoryInput } | { ok: false; errors: CategoryErrors } {
  const errors: CategoryErrors = {};
  const name = line(raw.name, 60);
  if (name.length < 2) errors.name = "Enter a category name.";
  const slug = slugify(line(raw.slug, 60) || name, 60);
  if (!slug) errors.slug = "Use letters and numbers in the URL handle.";
  const image = line(raw.image, 300);
  if (image && (!/^\/(media|images)\/[A-Za-z0-9._/-]+$/.test(image) || image.includes(".."))) errors.image = "Upload an image.";
  const description = typeof raw.description === "string" ? raw.description.trim().slice(0, 1000) : "";
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { name, slug, blurb: line(raw.blurb, 120), description, image } };
}

export async function listCategoriesWithCounts() {
  const [list, all] = await Promise.all([
    categories().find({}, { sort: { sortOrder: 1, name: 1 } }),
    products().find({}, { projection: { category: 1, status: 1 } }),
  ]);
  const counts = new Map<string, { total: number; active: number }>();
  for (const p of all) {
    const c = counts.get(p.category) ?? { total: 0, active: 0 };
    c.total++;
    if (p.status === "active") c.active++;
    counts.set(p.category, c);
  }
  return list.map((c) => ({ ...c, productCount: counts.get(c.slug)?.total ?? 0, activeCount: counts.get(c.slug)?.active ?? 0 }));
}

export function listCategories() {
  return categories().find({}, { sort: { sortOrder: 1, name: 1 } });
}

export function getCategoryById(id: string) {
  return categories().findOne({ id });
}

type Result = { ok: true; category: CategoryRecord } | { ok: false; errors: CategoryErrors; message?: string };

export async function createCategory(input: CategoryInput): Promise<Result> {
  const last = await categories().findOne({}, { sort: { sortOrder: -1 } });
  const cat: CategoryRecord = { ...input, id: `c_${secureId(10)}`, sortOrder: (last?.sortOrder ?? -1) + 1, createdAt: new Date().toISOString() };
  try {
    await categories().insertOne(cat);
  } catch (err) {
    if (err instanceof DuplicateError) return { ok: false, errors: { slug: "Another category already uses this URL handle." } };
    throw err;
  }
  return { ok: true, category: cat };
}

export async function updateCategory(id: string, input: CategoryInput): Promise<Result> {
  const current = await categories().findOne({ id });
  if (!current) return { ok: false, errors: {}, message: "This category no longer exists." };
  try {
    await categories().updateOne({ id }, { $set: { ...input, updatedAt: new Date().toISOString() } });
  } catch (err) {
    if (err instanceof DuplicateError) return { ok: false, errors: { slug: "Another category already uses this URL handle." } };
    throw err;
  }
  // Products reference categories by slug: carry them over to the new one.
  if (current.slug !== input.slug) await products().updateMany({ category: current.slug }, { $set: { category: input.slug } });
  if (current.image && current.image !== input.image) await releaseMedia([current.image]);
  return { ok: true, category: (await categories().findOne({ id }))! };
}

/** Move products from one category to another. */
export async function assignProducts(productIds: string[], slug: string): Promise<number> {
  if (!(await categories().findOne({ slug }))) return 0;
  return products().updateMany({ id: { $in: productIds } }, { $set: { category: slug, updatedAt: new Date().toISOString() } });
}

export type DeleteCategoryResult = { ok: true; moved: number } | { ok: false; message: string; productCount?: number };

/**
 * Delete a category. A category that still has products can only be deleted
 * by naming another category to move them to; products are never orphaned.
 */
export async function deleteCategory(id: string, reassignTo?: string): Promise<DeleteCategoryResult> {
  const cat = await categories().findOne({ id });
  if (!cat) return { ok: false, message: "This category no longer exists." };
  const count = await products().count({ category: cat.slug });
  let moved = 0;
  if (count > 0) {
    if (!reassignTo) return { ok: false, message: `${cat.name} still has ${count} product${count === 1 ? "" : "s"}. Choose where to move them first.`, productCount: count };
    const target = await categories().findOne({ slug: reassignTo });
    if (!target || target.id === id) return { ok: false, message: "Choose a different category to move the products to." };
    moved = await products().updateMany({ category: cat.slug }, { $set: { category: target.slug, updatedAt: new Date().toISOString() } });
  }
  // Re-check in case a product was added to it meanwhile.
  if ((await products().count({ category: cat.slug })) > 0) return { ok: false, message: "Products were added to this category meanwhile. Try again." };
  await categories().deleteMany({ id });
  if (cat.image) await releaseMedia([cat.image]);
  return { ok: true, moved };
}

export async function reorderCategories(ids: string[]) {
  for (const [i, id] of ids.entries()) await categories().updateOne({ id }, { $set: { sortOrder: i } });
}
