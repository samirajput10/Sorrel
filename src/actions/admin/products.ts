"use server";

import { refresh, updateTag } from "next/cache";

import { CATALOG_TAG } from "@/lib/catalog";
import { actor, adminAction, type ActionResult } from "@/lib/server/admin-action";
import { listCategories } from "@/lib/server/data/categories";
import {
  createProduct,
  deleteProducts,
  parseProductInput,
  setProductsFeatured,
  setProductsStatus,
  updateProduct,
} from "@/lib/server/data/products";

const ID = /^p[_A-Za-z0-9]{2,40}$/;

function ids(v: unknown): string[] | null {
  if (!Array.isArray(v) || !v.length || v.length > 500) return null;
  return v.every((x) => typeof x === "string" && ID.test(x)) ? (v as string[]) : null;
}

export async function saveProductAction(id: string | null, raw: unknown): Promise<ActionResult<{ id: string; slug: string }>> {
  return adminAction("products:edit", async (admin) => {
    if (id !== null && !ID.test(id)) return { ok: false, message: "Invalid product." };
    const cats = new Set((await listCategories()).map((c) => c.slug));
    const parsed = parseProductInput(raw, cats);
    if (!parsed.ok) return { ok: false, message: "Please fix the highlighted fields.", errors: parsed.errors };
    const res = id ? await updateProduct(id, parsed.value, actor(admin).name) : await createProduct(parsed.value, actor(admin).name);
    updateTag(CATALOG_TAG);
    if (!res.ok) {
      refresh();
      return { ok: false, message: res.message ?? "Please fix the highlighted fields.", errors: res.errors };
    }
    refresh();
    return { ok: true, message: id ? "Product saved." : "Product created.", data: { id: res.product.id, slug: res.product.slug } };
  });
}

export async function deleteProductsAction(productIds: string[]): Promise<ActionResult> {
  return adminAction("products:delete", async () => {
    const list = ids(productIds);
    if (!list) return { ok: false, message: "Select some products first." };
    const n = await deleteProducts(list);
    updateTag(CATALOG_TAG);
    refresh();
    return { ok: true, message: `Deleted ${n} product${n === 1 ? "" : "s"}. Past orders keep their details.` };
  });
}

export async function setProductsStatusAction(productIds: string[], status: string): Promise<ActionResult> {
  return adminAction("products:edit", async () => {
    const list = ids(productIds);
    if (!list || (status !== "active" && status !== "draft")) return { ok: false, message: "Invalid request." };
    const n = await setProductsStatus(list, status);
    updateTag(CATALOG_TAG);
    refresh();
    const skipped = list.length - n;
    return {
      ok: true,
      message:
        status === "active"
          ? `Published ${n} product${n === 1 ? "" : "s"}${skipped ? `; ${skipped} skipped because they have no images` : ""}.`
          : `Moved ${n} product${n === 1 ? "" : "s"} to drafts (hidden from the store).`,
    };
  });
}

export async function setProductsFeaturedAction(productIds: string[], featured: boolean): Promise<ActionResult> {
  return adminAction("products:edit", async () => {
    const list = ids(productIds);
    if (!list) return { ok: false, message: "Invalid request." };
    const n = await setProductsFeatured(list, featured === true);
    updateTag(CATALOG_TAG);
    refresh();
    return { ok: true, message: `${featured ? "Featured" : "Unfeatured"} ${n} product${n === 1 ? "" : "s"}.` };
  });
}
