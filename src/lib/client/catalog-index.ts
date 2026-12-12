"use client";

import { useEffect, useSyncExternalStore } from "react";

import type { ProductSummary } from "@/lib/catalog/types";

/**
 * Lazily fetched, shared product index (served statically from
 * /api/products). Used by search suggestions, the wishlist and recently
 * viewed, so the catalogue never ships in the main bundle.
 */
let data: ProductSummary[] | null = null;
let error = false;
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

export function loadIndex(): Promise<void> {
  if (data || inflight) return inflight ?? Promise.resolve();
  inflight = fetch("/api/products")
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<ProductSummary[]>;
    })
    .then((d) => {
      data = d;
      error = false;
    })
    .catch(() => {
      error = true;
    })
    .finally(() => {
      inflight = null;
      listeners.forEach((l) => l());
    });
  return inflight;
}

type IndexState = { status: "loading" } | { status: "error" } | { status: "ready"; items: ProductSummary[] };

let snapshot: IndexState = { status: "loading" };
function compute(): IndexState {
  const next: IndexState = data ? { status: "ready", items: data } : error ? { status: "error" } : { status: "loading" };
  if (next.status !== snapshot.status || (next.status === "ready" && snapshot.status === "ready" && next.items !== snapshot.items)) {
    snapshot = next;
  }
  return snapshot;
}

const LOADING: IndexState = { status: "loading" };

export function useProductIndex(enabled = true): IndexState {
  useEffect(() => {
    if (enabled) void loadIndex();
  }, [enabled]);
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    compute,
    () => LOADING,
  );
}
