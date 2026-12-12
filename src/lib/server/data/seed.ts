import "server-only";

import { seedCategories, seedProducts } from "@/lib/catalog/seed";
import { col, DuplicateError, type CategoryRecord, type MetaRecord, type OrderRecord, type ProductRecord } from "@/lib/server/db";

import { normalizeOrder } from "./order-model";

/**
 * One-time setup against an empty database: writes the initial catalogue and
 * upgrades records created by earlier versions. Each step is claimed through
 * a unique `meta` key, so concurrent processes never run it twice.
 */
let ready: Promise<void> | undefined;

export function ensureReady(): Promise<void> {
  ready ??= run().catch((err) => {
    ready = undefined;
    throw err;
  });
  return ready;
}

async function once(key: string, fn: () => Promise<void>) {
  const meta = col<MetaRecord>("meta");
  if (await meta.findOne({ key })) return;
  try {
    await meta.insertOne({ key, value: { startedAt: new Date().toISOString() } });
  } catch (err) {
    if (err instanceof DuplicateError) return;
    throw err;
  }
  await fn();
  await meta.updateOne({ key }, { $set: { value: { doneAt: new Date().toISOString() } } });
}

async function run() {
  await once("seed:catalog:v1", async () => {
    const categories = col<CategoryRecord>("categories");
    if ((await categories.count({})) === 0) {
      const now = new Date().toISOString();
      await categories.insertMany(seedCategories().map((c, i) => ({ ...c, id: `c${i + 1}`, sortOrder: i, createdAt: now })));
    }
    const products = col<ProductRecord>("products");
    if ((await products.count({})) === 0) await products.insertMany(seedProducts());
  });

  await once("migrate:orders:v2", async () => {
    const orders = col<OrderRecord>("orders");
    const legacy = await orders.find({ history: { $exists: false } });
    for (const o of legacy) {
      const n = normalizeOrder(o);
      await orders.updateOne({ id: o.id }, { $set: n as unknown as Record<string, unknown> });
    }
  });
}
