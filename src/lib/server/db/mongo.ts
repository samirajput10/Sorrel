import "server-only";

import { MongoClient, MongoServerError, type Db, type Document, type UpdateFilter } from "mongodb";

import { DuplicateError, UNIQUE_KEYS, type Collection, type CollectionName, type Store } from "./collection";

/**
 * MongoDB adapter, enabled when MONGODB_URI is set. Queries are passed to the
 * driver unchanged. The client is cached on globalThis so hot reloads and
 * serverless invocations reuse one connection pool.
 */
const g = globalThis as unknown as { __sorrelMongo?: Promise<Db> };

/** Secondary (non-unique) indexes backing the admin and storefront queries. */
const INDEXES: [CollectionName, Record<string, 1 | -1>][] = [
  ["users", { role: 1, createdAt: -1 }],
  ["users", { createdAt: -1 }],
  ["orders", { userId: 1, createdAt: -1 }],
  ["orders", { createdAt: -1 }],
  ["orders", { status: 1, createdAt: -1 }],
  ["orders", { "payment.status": 1, createdAt: -1 }],
  ["orders", { "payment.paidAt": 1 }],
  ["orders", { "refunds.at": 1 }],
  ["products", { status: 1, category: 1 }],
  ["products", { createdAt: -1 }],
  ["products", { price: 1 }],
  ["products", { totalStock: 1 }],
  ["stockMovements", { productId: 1, at: -1 }],
  ["stockMovements", { at: -1 }],
];

function connect(uri: string, dbName: string): Promise<Db> {
  if (!g.__sorrelMongo) {
    g.__sorrelMongo = (async () => {
      const client = new MongoClient(uri, { maxPoolSize: 10 });
      await client.connect();
      const db = client.db(dbName);
      const tasks: Promise<string>[] = [];
      for (const [name, keys] of Object.entries(UNIQUE_KEYS)) {
        for (const key of keys) {
          // Partial index so documents without the field (e.g. legacy records) don't collide.
          tasks.push(
            db.collection(name).createIndex({ [key]: 1 }, { unique: true, partialFilterExpression: { [key]: { $type: "string" } } }),
          );
        }
      }
      for (const [name, keys] of INDEXES) tasks.push(db.collection(name).createIndex(keys));
      await Promise.all(tasks);
      return db;
    })().catch((err) => {
      g.__sorrelMongo = undefined;
      throw err;
    });
  }
  return g.__sorrelMongo;
}

function dupField(err: MongoServerError): string {
  const key = err.keyPattern ? Object.keys(err.keyPattern)[0] : undefined;
  return key ?? "unknown";
}

async function guard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof MongoServerError && err.code === 11000) throw new DuplicateError(dupField(err));
    throw err;
  }
}

export function createMongoStore(uri: string, dbName = "sorrel"): Store {
  const db = () => connect(uri, dbName);

  function collection<T>(name: CollectionName): Collection<T> {
    const col = async () => (await db()).collection<Document>(name);
    const proj = (p?: Record<string, 1>) => ({ _id: 0, ...(p ?? {}) });
    const strip = (d: Document | null) => {
      if (!d) return null;
      const { _id, ...rest } = d;
      void _id;
      return rest as T;
    };

    return {
      findOne: async (filter, opts) => strip(await (await col()).findOne(filter, { projection: proj(opts?.projection), sort: opts?.sort })),
      find: async (filter, opts = {}) => {
        let cursor = (await col()).find(filter, { projection: proj(opts.projection) });
        if (opts.sort) cursor = cursor.sort(opts.sort);
        if (opts.skip) cursor = cursor.skip(opts.skip);
        if (opts.limit) cursor = cursor.limit(opts.limit);
        return (await cursor.toArray()) as T[];
      },
      count: async (filter) => (await col()).countDocuments(filter),
      insertOne: (doc) => guard(async () => void (await (await col()).insertOne({ ...(doc as Document) }))),
      insertMany: (docs) =>
        guard(async () => {
          if (docs.length) await (await col()).insertMany(docs.map((d) => ({ ...(d as Document) })), { ordered: true });
        }),
      updateOne: (filter, update) => guard(async () => (await (await col()).updateOne(filter, update as UpdateFilter<Document>)).matchedCount > 0),
      findOneAndUpdate: (filter, update) =>
        guard(async () => strip(await (await col()).findOneAndUpdate(filter, update as UpdateFilter<Document>, { returnDocument: "after", projection: { _id: 0 } }))),
      updateMany: (filter, update) => guard(async () => (await (await col()).updateMany(filter, update as UpdateFilter<Document>)).matchedCount),
      deleteMany: async (filter) => (await (await col()).deleteMany(filter)).deletedCount,
    };
  }

  return { collection, kind: "mongo" };
}
