import "server-only";

/**
 * A deliberately small, MongoDB-compatible collection API. Repositories are
 * written once against it; `mongo.ts` passes queries straight to the driver
 * and `file.ts` evaluates the same subset in memory for local development.
 *
 * Supported filter operators: equality (array fields match if they contain
 * the value), $in, $nin, $ne, $gt, $gte, $lt, $lte, $exists, $regex (+ $options
 * "i"), $or, $and. Dotted paths address nested fields. Supported update
 * operators: $set, $unset, $inc, $push.
 */
export type Filter = Record<string, unknown>;

export interface Update {
  $set?: Record<string, unknown>;
  $unset?: Record<string, "" | true>;
  $inc?: Record<string, number>;
  $push?: Record<string, unknown>;
}

export interface FindOptions {
  sort?: Record<string, 1 | -1>;
  skip?: number;
  limit?: number;
  /** Inclusion projection of top-level fields. */
  projection?: Record<string, 1>;
}

export interface Collection<T> {
  findOne(filter: Filter, options?: Pick<FindOptions, "projection" | "sort">): Promise<T | null>;
  find(filter: Filter, options?: FindOptions): Promise<T[]>;
  count(filter: Filter): Promise<number>;
  /** Throws DuplicateError when a unique index would be violated. */
  insertOne(doc: T): Promise<void>;
  insertMany(docs: T[]): Promise<void>;
  /** Returns true when a document matched. */
  updateOne(filter: Filter, update: Update): Promise<boolean>;
  /** Atomically updates one matching document and returns it after the update. */
  findOneAndUpdate(filter: Filter, update: Update): Promise<T | null>;
  updateMany(filter: Filter, update: Update): Promise<number>;
  deleteMany(filter: Filter): Promise<number>;
}

export interface Store {
  collection<T>(name: CollectionName): Collection<T>;
  readonly kind: "file" | "mongo";
}

export type CollectionName =
  | "users"
  | "orders"
  | "products"
  | "categories"
  | "stockMovements"
  | "subscribers"
  | "messages"
  | "meta";

export class DuplicateError extends Error {
  constructor(public field: string) {
    super(`Duplicate value for ${field}`);
  }
}

/** Unique keys per collection (mirrored by unique indexes in MongoDB). */
export const UNIQUE_KEYS: Partial<Record<CollectionName, string[]>> = {
  users: ["id", "email"],
  orders: ["id", "number"],
  products: ["id", "slug", "sku"],
  categories: ["id", "slug"],
  stockMovements: ["id"],
  subscribers: ["email"],
  meta: ["key"],
};

/** Escape user input for use inside a $regex. */
export function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
