"use server";

import { refresh, updateTag } from "next/cache";

import { CATALOG_TAG } from "@/lib/catalog";
import { actor, adminAction, type ActionResult } from "@/lib/server/admin-action";
import type { StockReason } from "@/lib/server/db";
import { changeStock, setStock, variantKeysOf } from "@/lib/server/data/inventory";
import { getProductById } from "@/lib/server/data/products";

const REASONS: StockReason[] = ["restock", "adjustment", "correction", "damaged"];

export interface StockAdjustment {
  mode: "add" | "remove" | "set";
  quantity: number | string;
  reason: string;
  note?: string;
}

export async function adjustStockAction(productId: string, key: string, input: StockAdjustment): Promise<ActionResult<{ level: number }>> {
  return adminAction("inventory:edit", async (admin) => {
    if (typeof productId !== "string" || !/^p[_A-Za-z0-9]{2,40}$/.test(productId) || typeof key !== "string" || key.length > 90) {
      return { ok: false, message: "Invalid variant." };
    }
    const product = await getProductById(productId);
    if (!product || !variantKeysOf(product).includes(key)) return { ok: false, message: "This variant no longer exists." };
    const mode = input?.mode;
    if (mode !== "add" && mode !== "remove" && mode !== "set") return { ok: false, message: "Choose how to change the stock." };
    const qty = Number(input.quantity);
    if (!Number.isInteger(qty) || qty < 0 || qty > 1_000_000 || (mode !== "set" && qty === 0)) {
      return { ok: false, message: "Enter a whole number.", errors: { quantity: mode === "set" ? "Enter 0 or more." : "Enter 1 or more." } };
    }
    const reason = REASONS.includes(input.reason as StockReason) ? (input.reason as StockReason) : null;
    if (!reason) return { ok: false, message: "Choose a reason.", errors: { reason: "Choose a reason." } };
    const note = typeof input.note === "string" ? input.note.replace(/\s+/g, " ").trim().slice(0, 200) || undefined : undefined;
    const ctx = { reason, by: actor(admin).name, note };

    let level: number | null;
    if (mode === "set") level = await setStock(productId, key, qty, ctx);
    else level = await changeStock(productId, key, mode === "add" ? qty : -qty, ctx);
    if (level === null) {
      const now = (await getProductById(productId))?.stock[key] ?? 0;
      return { ok: false, message: `Only ${now} in stock — can't remove ${qty}.`, errors: { quantity: `Only ${now} in stock.` } };
    }
    updateTag(CATALOG_TAG);
    refresh();
    return { ok: true, message: `Stock is now ${level}.`, data: { level } };
  });
}
