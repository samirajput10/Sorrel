"use client";

import { createStore, useStore } from "./store";

const validate = (v: unknown): string[] => (Array.isArray(v) ? v.filter((s): s is string => typeof s === "string").slice(0, 12) : []);

export const recentStore = createStore<string[]>([], "sorrel:recent:v1", validate);

export function trackRecentlyViewed(slug: string) {
  recentStore.set((s) => [slug, ...s.filter((x) => x !== slug)].slice(0, 12));
}

export function useRecent<S>(selector: (s: string[]) => S): S {
  return useStore(recentStore, selector);
}
