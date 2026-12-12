"use server";

import { refresh, updateTag } from "next/cache";

import { CATALOG_TAG } from "@/lib/catalog";
import { adminAction, type ActionResult } from "@/lib/server/admin-action";
import {
  assignProducts,
  createCategory,
  deleteCategory,
  listCategories,
  parseCategoryInput,
  reorderCategories,
  updateCategory,
} from "@/lib/server/data/categories";

const CAT_ID = /^c[A-Za-z0-9_-]{1,40}$/;
const PRODUCT_ID = /^p[_A-Za-z0-9]{2,40}$/;

function done(message: string): ActionResult {
  updateTag(CATALOG_TAG);
  refresh();
  return { ok: true, message };
}

export async function saveCategoryAction(id: string | null, raw: Record<string, unknown>): Promise<ActionResult> {
  return adminAction("categories:edit", async () => {
    if (id !== null && !CAT_ID.test(id)) return { ok: false, message: "Invalid category." };
    const parsed = parseCategoryInput(raw && typeof raw === "object" ? raw : {});
    if (!parsed.ok) return { ok: false, message: "Please fix the highlighted fields.", errors: parsed.errors };
    const res = id ? await updateCategory(id, parsed.value) : await createCategory(parsed.value);
    if (!res.ok) return { ok: false, message: res.message ?? "Please fix the highlighted fields.", errors: res.errors };
    return done(id ? `Saved ${res.category.name}.` : `Created ${res.category.name}.`);
  });
}

export async function deleteCategoryAction(id: string, reassignTo?: string): Promise<ActionResult> {
  return adminAction("categories:delete", async () => {
    if (!CAT_ID.test(id)) return { ok: false, message: "Invalid category." };
    const res = await deleteCategory(id, reassignTo && /^[a-z0-9-]{1,60}$/.test(reassignTo) ? reassignTo : undefined);
    if (!res.ok) return { ok: false, message: res.message };
    return done(res.moved ? `Category deleted. ${res.moved} product${res.moved === 1 ? "" : "s"} moved.` : "Category deleted.");
  });
}

export async function reorderCategoriesAction(ids: string[]): Promise<ActionResult> {
  return adminAction("categories:edit", async () => {
    const all = await listCategories();
    if (!Array.isArray(ids) || ids.length !== all.length || !ids.every((x) => typeof x === "string" && CAT_ID.test(x)) || new Set(ids).size !== ids.length) {
      return { ok: false, message: "The category list changed. Reload and try again." };
    }
    if (!all.every((c) => ids.includes(c.id))) return { ok: false, message: "The category list changed. Reload and try again." };
    await reorderCategories(ids);
    return done("Order saved.");
  });
}

export async function assignProductsAction(productIds: string[], slug: string): Promise<ActionResult> {
  return adminAction("categories:edit", async () => {
    if (!Array.isArray(productIds) || !productIds.length || productIds.length > 500 || !productIds.every((x) => typeof x === "string" && PRODUCT_ID.test(x))) {
      return { ok: false, message: "Select some products first." };
    }
    if (typeof slug !== "string" || !/^[a-z0-9-]{1,60}$/.test(slug)) return { ok: false, message: "Choose a category." };
    const n = await assignProducts(productIds, slug);
    if (!n) return { ok: false, message: "That category no longer exists." };
    return done(`Moved ${n} product${n === 1 ? "" : "s"}.`);
  });
}
