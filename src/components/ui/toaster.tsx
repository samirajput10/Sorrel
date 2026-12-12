"use client";

import { CheckCircle2, AlertCircle, X } from "lucide-react";
import Link from "next/link";

import { dismissToast, useToasts } from "@/lib/client/toast";

import { cn } from "./cn";

export function Toaster() {
  const toasts = useToasts();
  return (
    <div
      aria-live="polite"
      aria-relevant="additions"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.tone === "error" ? "alert" : "status"}
          className={cn(
            "pointer-events-auto flex w-full max-w-md animate-slide-up items-center gap-3 rounded-md px-4 py-3 text-sm shadow-pop",
            t.tone === "error" ? "bg-danger text-white" : "bg-ink text-paper",
          )}
        >
          {t.tone === "success" && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#9fd3ae]" aria-hidden="true" />}
          {t.tone === "error" && <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />}
          <span className="flex-1">{t.message}</span>
          {t.action &&
            (t.action.href ? (
              <Link href={t.action.href} onClick={() => dismissToast(t.id)} className="font-medium underline underline-offset-4">
                {t.action.label}
              </Link>
            ) : (
              <button
                type="button"
                className="font-medium underline underline-offset-4"
                onClick={() => {
                  t.action?.onClick?.();
                  dismissToast(t.id);
                }}
              >
                {t.action.label}
              </button>
            ))}
          <button type="button" onClick={() => dismissToast(t.id)} aria-label="Dismiss notification" className="-mr-1 rounded-full p-1 opacity-70 hover:opacity-100">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
