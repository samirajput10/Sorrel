"use client";

import { useSyncExternalStore } from "react";

/**
 * Minimal external store with optional localStorage persistence and
 * cross-tab sync. Components subscribe through `useStore(selector)` and only
 * re-render when the selected slice changes (by reference).
 */
export interface Store<T> {
  get(): T;
  set(next: T | ((prev: T) => T)): void;
  subscribe(fn: () => void): () => void;
  /** Snapshot used during SSR and hydration. */
  initial: T;
}

export function createStore<T>(initial: T, persistKey?: string, validate?: (v: unknown) => T): Store<T> {
  let state = initial;
  let hydrated = !persistKey;
  const listeners = new Set<() => void>();

  const read = () => {
    if (hydrated || typeof window === "undefined") return;
    hydrated = true;
    try {
      const raw = window.localStorage.getItem(persistKey!);
      if (raw) state = validate ? validate(JSON.parse(raw)) : (JSON.parse(raw) as T);
    } catch {
      state = initial;
    }
    window.addEventListener("storage", (e) => {
      if (e.key !== persistKey) return;
      try {
        state = e.newValue ? (validate ? validate(JSON.parse(e.newValue)) : JSON.parse(e.newValue)) : initial;
      } catch {
        state = initial;
      }
      listeners.forEach((l) => l());
    });
  };

  return {
    initial,
    get() {
      read();
      return state;
    },
    set(next) {
      read();
      state = typeof next === "function" ? (next as (p: T) => T)(state) : next;
      if (persistKey) {
        try {
          window.localStorage.setItem(persistKey, JSON.stringify(state));
        } catch {
          /* storage full or disabled: keep in-memory state */
        }
      }
      listeners.forEach((l) => l());
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

export function useStore<T, S>(store: Store<T>, selector: (s: T) => S): S {
  return useSyncExternalStore(
    store.subscribe,
    () => selector(store.get()),
    () => selector(store.initial),
  );
}

/** False during SSR and hydration, true afterwards (lets UI show skeletons instead of empty states). */
const noop = () => () => {};
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}
