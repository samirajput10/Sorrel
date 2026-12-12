import "server-only";

import { variantLabel } from "@/lib/catalog/helpers";
import { col, type Filter, type ProductRecord, type StockMovement, type StockReason } from "@/lib/server/db";
import { secureId } from "@/lib/server/ids";

const products = () => col<ProductRecord>("products");
const movements = () => col<StockMovement>("stockMovements");

export interface StockChangeContext {
  reason: StockReason;
  by: string;
  note?: string;
  orderId?: string;
  orderNumber?: string;
}

async function record(p: ProductRecord, key: string, delta: number, after: number, ctx: StockChangeContext) {
  await movements().insertOne({
    id: secureId(16),
    at: new Date().toISOString(),
    productId: p.id,
    productName: p.name,
    sku: p.sku,
    variantKey: key,
    variantLabel: variantLabel(p, key),
    delta,
    after,
    reason: ctx.reason,
    note: ctx.note,
    orderId: ctx.orderId,
    orderNumber: ctx.orderNumber,
    by: ctx.by,
  });
}

/**
 * Atomically add (positive) or remove (negative) stock for one variant.
 * Removals only succeed when enough stock remains, so concurrent checkouts
 * can never oversell. Returns the new level, or null if there was not enough.
 */
export async function changeStock(productId: string, key: string, delta: number, ctx: StockChangeContext): Promise<number | null> {
  if (!Number.isInteger(delta) || delta === 0) throw new Error("Stock change must be a non-zero integer");
  const filter: Filter = { id: productId };
  if (delta < 0) filter[`stock.${key}`] = { $gte: -delta };
  const updated = await products().findOneAndUpdate(filter, {
    $inc: { [`stock.${key}`]: delta, totalStock: delta },
    $set: { updatedAt: new Date().toISOString() },
  });
  if (!updated) return null;
  const after = updated.stock[key] ?? 0;
  await record(updated, key, delta, after, ctx);
  return after;
}

/**
 * Set a variant to an absolute level (stock counts, corrections). Uses an
 * optimistic check on the current value and retries if an order lands in
 * between, so totals never drift.
 */
export async function setStock(productId: string, key: string, level: number, ctx: StockChangeContext): Promise<number> {
  if (!Number.isInteger(level) || level < 0) throw new Error("Stock must be a whole number of 0 or more");
  for (let attempt = 0; attempt < 5; attempt++) {
    const p = await products().findOne({ id: productId }, { projection: { stock: 1 } });
    if (!p) throw new Error("Product not found");
    const current = p.stock?.[key];
    if (current === level) return level;
    const delta = level - (current ?? 0);
    const filter: Filter = { id: productId, [`stock.${key}`]: current === undefined ? { $exists: false } : current };
    const updated = await products().findOneAndUpdate(filter, {
      $set: { [`stock.${key}`]: level, updatedAt: new Date().toISOString() },
      $inc: { totalStock: delta },
    });
    if (updated) {
      if (delta) await record(updated, key, delta, level, ctx);
      return level;
    }
  }
  throw new Error("Stock is changing too quickly. Please try again.");
}

/** Remove a variant (e.g. a deleted size) and its stock from a product. */
export async function removeVariant(productId: string, key: string, ctx: StockChangeContext): Promise<void> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const p = await products().findOne({ id: productId }, { projection: { stock: 1 } });
    if (!p || p.stock?.[key] === undefined) return;
    const current = p.stock[key];
    const updated = await products().findOneAndUpdate(
      { id: productId, [`stock.${key}`]: current },
      { $unset: { [`stock.${key}`]: "" }, $inc: { totalStock: -current } },
    );
    if (updated) {
      if (current) await record({ ...updated, stock: { ...updated.stock, [key]: 0 } }, key, -current, 0, ctx);
      return;
    }
  }
  throw new Error("Stock is changing too quickly. Please try again.");
}

export interface ReserveLine {
  productId: string;
  key: string;
  quantity: number;
}

/**
 * Take stock for every line of an order, all or nothing. Each decrement is
 * atomic; if one line fails, the lines already taken are put back.
 */
export async function reserveStock(
  lines: ReserveLine[],
  ctx: StockChangeContext,
): Promise<{ ok: true } | { ok: false; failed: ReserveLine }> {
  const taken: ReserveLine[] = [];
  for (const line of lines) {
    const res = await changeStock(line.productId, line.key, -line.quantity, ctx);
    if (res === null) {
      for (const t of taken) {
        await changeStock(t.productId, t.key, t.quantity, { ...ctx, reason: "correction", note: "Checkout rolled back" });
      }
      return { ok: false, failed: line };
    }
    taken.push(line);
  }
  return { ok: true };
}

// --------------------------------------------------------------- reporting

export interface MovementQuery {
  productId?: string;
  reason?: StockReason;
  page?: number;
  perPage?: number;
}

export async function listMovements(q: MovementQuery) {
  const filter: Filter = {};
  if (q.productId) filter.productId = q.productId;
  if (q.reason) filter.reason = q.reason;
  const perPage = q.perPage ?? 25;
  const total = await movements().count(filter);
  const pageCount = Math.max(1, Math.ceil(total / perPage));
  const page = Math.min(Math.max(1, q.page ?? 1), pageCount);
  const items = await movements().find(filter, { sort: { at: -1 }, skip: (page - 1) * perPage, limit: perPage });
  return { items, total, page, pageCount, perPage };
}

export interface VariantRow {
  productId: string;
  name: string;
  sku: string;
  status: ProductRecord["status"];
  image?: string;
  key: string;
  label: string;
  stock: number;
  threshold: number;
  level: "out" | "low" | "ok";
}

/** Every variant of every product with its stock level (for the inventory screen and alerts). */
export async function variantRows(): Promise<VariantRow[]> {
  const list = await products().find(
    {},
    { projection: { id: 1, name: 1, sku: 1, status: 1, stock: 1, colors: 1, sizes: 1, lowStockThreshold: 1, images: 1 }, sort: { name: 1 } },
  );
  const rows: VariantRow[] = [];
  for (const p of list) {
    const keys = variantKeysOf(p);
    for (const key of keys) {
      const stock = p.stock?.[key] ?? 0;
      const threshold = p.lowStockThreshold ?? 5;
      rows.push({
        productId: p.id,
        name: p.name,
        sku: p.sku,
        status: p.status,
        image: p.images?.[0]?.url,
        key,
        label: variantLabel(p, key),
        stock,
        threshold,
        level: stock <= 0 ? "out" : stock <= threshold ? "low" : "ok",
      });
    }
  }
  return rows;
}

export function variantKeysOf(p: Pick<ProductRecord, "colors" | "sizes">): string[] {
  const keys: string[] = [];
  for (const c of p.colors ?? []) {
    if (p.sizes?.length) for (const s of p.sizes) keys.push(`${c.id}/${s.id}`);
    else keys.push(c.id);
  }
  return keys;
}

/** Products with at least one low (but not empty) variant, and products with an empty variant. */
export async function stockAlerts() {
  const rows = await variantRows();
  const low = new Set<string>();
  const out = new Set<string>();
  for (const r of rows) {
    if (r.status !== "active") continue;
    if (r.level === "low") low.add(r.productId);
    if (r.level === "out") out.add(r.productId);
  }
  return {
    lowProducts: low.size,
    outProducts: out.size,
    lowVariants: rows.filter((r) => r.status === "active" && r.level === "low").length,
    outVariants: rows.filter((r) => r.status === "active" && r.level === "out").length,
  };
}
