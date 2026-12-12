"use client";

import { MAX_QTY_PER_LINE } from "@/lib/pricing";
import { createStore, useStore } from "./store";
import { ui } from "./ui";

export interface CartLine {
  slug: string;
  name: string;
  colorId: string;
  colorName: string;
  sizeId: string | null;
  sizeName: string | null;
  /** Unit price in cents at the time it was added; re-validated at checkout. */
  price: number;
  image: string;
  quantity: number;
  /** Stock available when added, used to cap the quantity stepper. */
  maxQuantity: number;
}

export interface CartState {
  lines: CartLine[];
  promo: string | null;
}

export const lineKey = (l: Pick<CartLine, "slug" | "colorId" | "sizeId">) => `${l.slug}|${l.colorId}|${l.sizeId ?? ""}`;

function validate(v: unknown): CartState {
  const s = v as Partial<CartState>;
  const lines = Array.isArray(s?.lines)
    ? s.lines.filter(
        (l): l is CartLine =>
          !!l && typeof l.slug === "string" && typeof l.price === "number" && Number.isInteger(l.quantity) && l.quantity > 0,
      )
    : [];
  return { lines: lines.slice(0, 50), promo: typeof s?.promo === "string" ? s.promo : null };
}

export const cartStore = createStore<CartState>({ lines: [], promo: null }, "sorrel:cart:v1", validate);

const clampQty = (q: number, max: number) => Math.max(1, Math.min(q, Math.min(MAX_QTY_PER_LINE, Math.max(1, max))));

export const cart = {
  add(line: Omit<CartLine, "quantity">, quantity = 1) {
    let added = quantity;
    cartStore.set((s) => {
      const key = lineKey(line);
      const existing = s.lines.find((l) => lineKey(l) === key);
      if (existing) {
        const q = clampQty(existing.quantity + quantity, line.maxQuantity);
        added = q - existing.quantity;
        return { ...s, lines: s.lines.map((l) => (lineKey(l) === key ? { ...l, ...line, quantity: q } : l)) };
      }
      const q = clampQty(quantity, line.maxQuantity);
      added = q;
      return { ...s, lines: [{ ...line, quantity: q }, ...s.lines] };
    });
    return added;
  },
  setQuantity(key: string, quantity: number) {
    cartStore.set((s) => ({
      ...s,
      lines: s.lines.map((l) => (lineKey(l) === key ? { ...l, quantity: clampQty(quantity, l.maxQuantity) } : l)),
    }));
  },
  remove(key: string) {
    let removed: CartLine | undefined;
    cartStore.set((s) => {
      removed = s.lines.find((l) => lineKey(l) === key);
      return { ...s, lines: s.lines.filter((l) => lineKey(l) !== key) };
    });
    return removed;
  },
  restore(line: CartLine) {
    cartStore.set((s) => ({ ...s, lines: [line, ...s.lines.filter((l) => lineKey(l) !== lineKey(line))] }));
  },
  setPromo(code: string | null) {
    cartStore.set((s) => ({ ...s, promo: code }));
  },
  clear() {
    cartStore.set({ lines: [], promo: null });
  },
  open() {
    ui.set((s) => ({ ...s, cartOpen: true }));
  },
};

export function useCart<S>(selector: (s: CartState) => S): S {
  return useStore(cartStore, selector);
}

export const selectCount = (s: CartState) => s.lines.reduce((n, l) => n + l.quantity, 0);
export const selectSubtotal = (s: CartState) => s.lines.reduce((n, l) => n + l.price * l.quantity, 0);
