"use client";

import { createStore, useStore } from "./store";

export interface UIState {
  cartOpen: boolean;
  searchOpen: boolean;
  menuOpen: boolean;
}

export const ui = createStore<UIState>({ cartOpen: false, searchOpen: false, menuOpen: false });

export function useUI<S>(selector: (s: UIState) => S): S {
  return useStore(ui, selector);
}

export const setUI = (patch: Partial<UIState>) => ui.set((s) => ({ ...s, ...patch }));
