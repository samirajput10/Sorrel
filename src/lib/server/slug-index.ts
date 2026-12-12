/**
 * Known storefront slugs for the proxy's 404 check. The proxy runs outside
 * React's server environment, so this reads the store directly (no
 * "server-only" imports) and caches the result for a few seconds. It fails
 * open: if the store can't be read, requests pass through to the pages,
 * which still call notFound() themselves.
 */
import { promises as fs } from "node:fs";
import path from "node:path";

interface SlugIndex {
  products: Set<string>;
  categories: Set<string>;
}

const TTL_MS = 5_000;
let cached: { at: number; value: SlugIndex | null } | undefined;
let inflight: Promise<SlugIndex | null> | undefined;

async function loadFromMongo(uri: string): Promise<SlugIndex> {
  const { MongoClient } = await import("mongodb");
  const g = globalThis as unknown as { __sorrelProxyMongo?: Promise<InstanceType<typeof MongoClient>> };
  g.__sorrelProxyMongo ??= new MongoClient(uri, { maxPoolSize: 2 }).connect();
  const db = (await g.__sorrelProxyMongo).db(process.env.MONGODB_DB || "sorrel");
  const [products, categories] = await Promise.all([
    db.collection("products").find({ status: "active" }, { projection: { slug: 1, _id: 0 } }).toArray(),
    db.collection("categories").find({}, { projection: { slug: 1, _id: 0 } }).toArray(),
  ]);
  return { products: new Set(products.map((p) => String(p.slug))), categories: new Set(categories.map((c) => String(c.slug))) };
}

async function loadFromFile(): Promise<SlugIndex | null> {
  const file = path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.DATA_DIR || ".data", "db.json");
  const raw = await fs.readFile(/*turbopackIgnore: true*/ file, "utf8").catch(() => null);
  if (!raw) return null;
  const data = JSON.parse(raw) as { products?: { slug: string; status?: string }[]; categories?: { slug: string }[] };
  if (!data.products?.length) return null; // not seeded yet
  return {
    products: new Set(data.products.filter((p) => p.status !== "draft").map((p) => p.slug)),
    categories: new Set((data.categories ?? []).map((c) => c.slug)),
  };
}

export async function slugIndex(): Promise<SlugIndex | null> {
  if (cached && Date.now() - cached.at < TTL_MS) return cached.value;
  inflight ??= (process.env.MONGODB_URI ? loadFromMongo(process.env.MONGODB_URI) : loadFromFile())
    .catch(() => null)
    .then((value) => {
      cached = { at: Date.now(), value };
      inflight = undefined;
      return value;
    });
  return inflight;
}
