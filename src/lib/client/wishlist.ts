"use client";

import { createStore, useStore } from "./store";
import { toast } from "./toast";

const validate = (v: unknown): string[] => (Array.isArray(v) ? v.filter((s): s is string => typeof s === "string").slice(0, 100) : []);

export const wishlistStore = createStore<string[]>([], "sorrel:wishlist:v1", validate);

export function useWishlist<S>(selector: (s: string[]) => S): S {
  return useStore(wishlistStore, selector);
}

export function toggleWishlist(slug: string, name: string) {
  const has = wishlistStore.get().includes(slug);
  wishlistStore.set((s) => (has ? s.filter((x) => x !== slug) : [slug, ...s]));
  toast(has ? `Removed ${name} from your wishlist` : `Saved ${name} to your wishlist`, {
    action: has
      ? { label: "Undo", onClick: () => wishlistStore.set((s) => (s.includes(slug) ? s : [slug, ...s])) }
      : { label: "View", href: "/wishlist" },
  });
}
