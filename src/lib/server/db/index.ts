import "server-only";

import path from "node:path";

import type { Collection, CollectionName, Store } from "./collection";
import { createFileStore } from "./file";
import { createMongoStore } from "./mongo";

export * from "./types";
export { escapeRegex, type Filter, type Update } from "./collection";

let store: Store | undefined;

/** Directory for the file store and local uploads (DATA_DIR, default ./.data). */
export function dataDir(): string {
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.DATA_DIR || ".data");
}

/** The configured store: MongoDB when MONGODB_URI is set, else the local JSON file. */
export function getStore(): Store {
  if (!store) {
    const uri = process.env.MONGODB_URI;
    store = uri ? createMongoStore(uri, process.env.MONGODB_DB || "sorrel") : createFileStore(path.join(dataDir(), "db.json"));
  }
  return store;
}

export function col<T>(name: CollectionName): Collection<T> {
  return getStore().collection<T>(name);
}
