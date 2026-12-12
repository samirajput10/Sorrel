"use client";

import { createStore, useStore } from "./store";

export interface ToastAction {
  label: string;
  href?: string;
  onClick?: () => void;
}

export interface Toast {
  id: number;
  message: string;
  tone: "default" | "success" | "error";
  action?: ToastAction;
}

const toasts = createStore<Toast[]>([]);
let seq = 0;

export function toast(message: string, opts: { tone?: Toast["tone"]; action?: ToastAction; duration?: number } = {}) {
  const id = ++seq;
  toasts.set((s) => [...s.slice(-2), { id, message, tone: opts.tone ?? "default", action: opts.action }]);
  window.setTimeout(() => dismissToast(id), opts.duration ?? 4500);
  return id;
}

export function dismissToast(id: number) {
  toasts.set((s) => s.filter((t) => t.id !== id));
}

export function useToasts(): Toast[] {
  return useStore(toasts, (s) => s);
}
