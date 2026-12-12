"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

import { cn } from "./cn";

/**
 * Modal side sheet built on the native <dialog> element: focus trapping,
 * Escape to close, inert background and top-layer stacking come for free.
 */
export function Sheet({
  open,
  onClose,
  side = "right",
  title,
  titleId,
  children,
  className,
  hideTitle,
}: {
  open: boolean;
  onClose: () => void;
  side?: "right" | "left" | "top";
  title: string;
  titleId: string;
  children: ReactNode;
  className?: string;
  hideTitle?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      document.documentElement.style.overflow = "hidden";
    } else if (!open && d.open) {
      d.close();
    }
  }, [open]);

  useEffect(() => () => void (document.documentElement.style.overflow = ""), []);

  const position =
    side === "right"
      ? "ml-auto h-dvh max-h-dvh w-full max-w-[440px] animate-slide-in-right"
      : side === "left"
        ? "mr-auto h-dvh max-h-dvh w-[88%] max-w-[380px] animate-slide-in-left"
        : "mb-auto w-full max-w-none animate-slide-up";

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={() => {
        document.documentElement.style.overflow = "";
        if (open) onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={cn(
        "m-0 bg-paper p-0 text-ink shadow-drawer outline-none backdrop:animate-fade-in backdrop:bg-ink/40 open:flex open:flex-col",
        position,
        className,
      )}
    >
      <div className={cn("flex items-center justify-between border-b border-line px-5 py-4", hideTitle && "sr-only")}>
        <h2 id={titleId} className="text-base font-medium">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="-mr-2 inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-paper-2"
          aria-label="Close"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      {children}
    </dialog>
  );
}
