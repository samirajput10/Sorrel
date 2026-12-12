import "server-only";

import { promises as fs } from "node:fs";
import path from "node:path";

import { DuplicateError, UNIQUE_KEYS, type Collection, type CollectionName, type Filter, type FindOptions, type Store, type Update } from "./collection";

/**
 * JSON file store for local development and single-instance deployments.
 * Queries use the same MongoDB subset as the Mongo adapter (see collection.ts).
 * Writes are serialised through a promise queue and committed atomically
 * (temp file + rename). The cache is invalidated when the file changes on
 * disk, so separate module instances (e.g. proxy and app) stay consistent.
 */
type Doc = Record<string, unknown>;
type Shape = Record<string, Doc[]>;

// ------------------------------------------------------------------ matching

function getPath(doc: unknown, p: string): unknown {
  let cur: unknown = doc;
  for (const key of p.split(".")) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = (cur as Doc)[key];
  }
  return cur;
}

/** Like getPath, but walks into arrays the way MongoDB queries do ("refunds.at"). */
function queryPath(doc: unknown, p: string): unknown {
  const keys = p.split(".");
  let cur: unknown = doc;
  for (let i = 0; i < keys.length; i++) {
    if (Array.isArray(cur) && !/^\d+$/.test(keys[i])) {
      const rest = keys.slice(i).join(".");
      return cur.flatMap((el) => {
        const v = queryPath(el, rest);
        return v === undefined ? [] : Array.isArray(v) ? v : [v];
      });
    }
    if (cur == null || typeof cur !== "object") return undefined;
    cur = (cur as Doc)[keys[i]];
  }
  return cur;
}

function setPath(doc: Doc, p: string, value: unknown) {
  const keys = p.split(".");
  let cur: Doc = doc;
  for (const k of keys.slice(0, -1)) {
    if (cur[k] == null || typeof cur[k] !== "object") cur[k] = {};
    cur = cur[k] as Doc;
  }
  cur[keys[keys.length - 1]] = value;
}

function unsetPath(doc: Doc, p: string) {
  const keys = p.split(".");
  const parent = keys.length > 1 ? getPath(doc, keys.slice(0, -1).join(".")) : doc;
  if (parent && typeof parent === "object") delete (parent as Doc)[keys[keys.length - 1]];
}

function cmp(a: unknown, b: unknown): number {
  if (a == null && b == null) return 0;
  if (a == null) return -1;
  if (b == null) return 1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "boolean" && typeof b === "boolean") return Number(a) - Number(b);
  const sa = String(a);
  const sb = String(b);
  return sa < sb ? -1 : sa > sb ? 1 : 0;
}

function eq(value: unknown, q: unknown): boolean {
  if (Array.isArray(value) && !Array.isArray(q)) return value.some((v) => eq(v, q));
  if (q === null) return value == null;
  if (typeof q === "object") return JSON.stringify(value) === JSON.stringify(q);
  return value === q;
}

function matchOps(value: unknown, ops: Doc): boolean {
  // Range operators on an array match when any element does (MongoDB semantics).
  const any = (test: (v: unknown) => boolean) => (Array.isArray(value) ? value.some(test) : test(value));
  for (const [op, arg] of Object.entries(ops)) {
    switch (op) {
      case "$in":
        if (!(arg as unknown[]).some((a) => eq(value, a))) return false;
        break;
      case "$nin":
        if ((arg as unknown[]).some((a) => eq(value, a))) return false;
        break;
      case "$ne":
        if (eq(value, arg)) return false;
        break;
      case "$gt":
        if (!any((v) => v != null && !(cmp(v, arg) <= 0))) return false;
        break;
      case "$gte":
        if (!any((v) => v != null && !(cmp(v, arg) < 0))) return false;
        break;
      case "$lt":
        if (!any((v) => v != null && !(cmp(v, arg) >= 0))) return false;
        break;
      case "$lte":
        if (!any((v) => v != null && !(cmp(v, arg) > 0))) return false;
        break;
      case "$exists":
        if ((value !== undefined) !== Boolean(arg)) return false;
        break;
      case "$regex": {
        const re = new RegExp(String(arg), String(ops.$options ?? ""));
        const vals = Array.isArray(value) ? value : [value];
        if (!vals.some((v) => typeof v === "string" && re.test(v))) return false;
        break;
      }
      case "$options":
        break;
      default:
        throw new Error(`Unsupported operator ${op}`);
    }
  }
  return true;
}

export function matches(doc: Doc, filter: Filter): boolean {
  for (const [key, q] of Object.entries(filter)) {
    if (key === "$or") {
      if (!(q as Filter[]).some((f) => matches(doc, f))) return false;
      continue;
    }
    if (key === "$and") {
      if (!(q as Filter[]).every((f) => matches(doc, f))) return false;
      continue;
    }
    const value = queryPath(doc, key);
    const isOps = q && typeof q === "object" && !Array.isArray(q) && Object.keys(q).some((k) => k.startsWith("$"));
    if (isOps ? !matchOps(value, q as Doc) : !eq(value, q)) return false;
  }
  return true;
}

function applyUpdate(doc: Doc, u: Update) {
  for (const [p, v] of Object.entries(u.$set ?? {})) setPath(doc, p, structuredClone(v));
  for (const p of Object.keys(u.$unset ?? {})) unsetPath(doc, p);
  for (const [p, v] of Object.entries(u.$inc ?? {})) setPath(doc, p, (Number(getPath(doc, p)) || 0) + v);
  for (const [p, v] of Object.entries(u.$push ?? {})) {
    const arr = getPath(doc, p);
    setPath(doc, p, [...(Array.isArray(arr) ? arr : []), structuredClone(v)]);
  }
}

function sortDocs(docs: Doc[], sort?: Record<string, 1 | -1>): Doc[] {
  if (!sort) return docs;
  const keys = Object.entries(sort);
  return [...docs].sort((a, b) => {
    for (const [k, dir] of keys) {
      const c = cmp(getPath(a, k), getPath(b, k));
      if (c) return c * dir;
    }
    return 0;
  });
}

function project(doc: Doc, projection?: Record<string, 1>): Doc {
  const copy = structuredClone(doc);
  if (!projection) return copy;
  const out: Doc = {};
  for (const k of Object.keys(projection)) if (k in copy) out[k] = copy[k];
  return out;
}

// --------------------------------------------------------------------- store

export function createFileStore(file: string): Store {
  let cache: Shape | null = null;
  let cacheMtime = 0;
  let queue: Promise<unknown> = Promise.resolve();

  async function load(): Promise<Shape> {
    let mtime = 0;
    try {
      mtime = (await fs.stat(/*turbopackIgnore: true*/ file)).mtimeMs;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    }
    if (cache && mtime === cacheMtime) return cache;
    if (!mtime) {
      cache = {};
    } else {
      cache = JSON.parse(await fs.readFile(/*turbopackIgnore: true*/ file, "utf8")) as Shape;
    }
    cacheMtime = mtime;
    return cache;
  }

  async function persist(data: Shape) {
    await fs.mkdir(/*turbopackIgnore: true*/ path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(/*turbopackIgnore: true*/ tmp, JSON.stringify(data), "utf8");
    await fs.rename(/*turbopackIgnore: true*/ tmp, /*turbopackIgnore: true*/ file);
    cacheMtime = (await fs.stat(/*turbopackIgnore: true*/ file)).mtimeMs;
  }

  function write<T>(fn: (data: Shape) => T): Promise<T> {
    const run = queue.then(async () => {
      const data = await load();
      // Work on a copy so a thrown error leaves the cache untouched.
      const draft = structuredClone(data);
      const result = fn(draft);
      await persist(draft);
      cache = draft;
      return result;
    });
    queue = run.catch(() => undefined);
    return run;
  }

  const read = async <T>(fn: (data: Shape) => T): Promise<T> => {
    await queue;
    return fn(await load());
  };

  function collection<T>(name: CollectionName): Collection<T> {
    const rows = (d: Shape) => (d[name] ??= []);
    const unique = UNIQUE_KEYS[name] ?? [];
    const checkUnique = (all: Doc[], doc: Doc, self?: Doc) => {
      for (const k of unique) {
        const v = doc[k];
        if (v === undefined || v === null || v === "") continue;
        if (all.some((o) => o !== self && o[k] === v)) throw new DuplicateError(k);
      }
    };

    return {
      findOne: (filter, opts) =>
        read((d) => {
          const hit = sortDocs(rows(d).filter((r) => matches(r, filter)), opts?.sort)[0];
          return (hit ? project(hit, opts?.projection) : null) as T | null;
        }),
      find: (filter, opts: FindOptions = {}) =>
        read((d) => {
          let list = sortDocs(rows(d).filter((r) => matches(r, filter)), opts.sort);
          if (opts.skip) list = list.slice(opts.skip);
          if (opts.limit) list = list.slice(0, opts.limit);
          return list.map((r) => project(r, opts.projection)) as T[];
        }),
      count: (filter) => read((d) => rows(d).filter((r) => matches(r, filter)).length),
      insertOne: (doc) =>
        write((d) => {
          const all = rows(d);
          checkUnique(all, doc as Doc);
          all.push(structuredClone(doc) as Doc);
        }),
      insertMany: (docs) =>
        write((d) => {
          const all = rows(d);
          for (const doc of docs) {
            checkUnique(all, doc as Doc);
            all.push(structuredClone(doc) as Doc);
          }
        }),
      updateOne: (filter, update) =>
        write((d) => {
          const all = rows(d);
          const hit = all.find((r) => matches(r, filter));
          if (!hit) return false;
          applyUpdate(hit, update);
          checkUnique(all, hit, hit);
          return true;
        }),
      findOneAndUpdate: (filter, update) =>
        write((d) => {
          const all = rows(d);
          const hit = all.find((r) => matches(r, filter));
          if (!hit) return null;
          applyUpdate(hit, update);
          checkUnique(all, hit, hit);
          return structuredClone(hit) as T;
        }),
      updateMany: (filter, update) =>
        write((d) => {
          const all = rows(d);
          let n = 0;
          for (const r of all) {
            if (!matches(r, filter)) continue;
            applyUpdate(r, update);
            checkUnique(all, r, r);
            n++;
          }
          return n;
        }),
      deleteMany: (filter) =>
        write((d) => {
          const all = rows(d);
          const keep = all.filter((r) => !matches(r, filter));
          d[name] = keep;
          return all.length - keep.length;
        }),
    };
  }

  return { collection, kind: "file" };
}
