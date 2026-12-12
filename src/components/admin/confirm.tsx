"use client";

import { AlertTriangle } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { createStore, useStore } from "@/lib/client/store";

interface ConfirmRequest {
  title: string;
  body?: ReactNode;
  confirmLabel?: string;
  tone?: "danger" | "default";
  resolve: (ok: boolean) => void;
}

const store = createStore<ConfirmRequest | null>(null);

/** Ask for confirmation before a destructive or irreversible action. */
export function confirmAction(opts: Omit<ConfirmRequest, "resolve">): Promise<boolean> {
  return new Promise((resolve) => {
    store.get()?.resolve(false);
    store.set({ ...opts, resolve });
  });
}

export function ConfirmHost() {
  const req = useStore(store, (s) => s);
  return req ? <ConfirmDialog key={req.title + String(req.body)} req={req} /> : null;
}

function ConfirmDialog({ req }: { req: ConfirmRequest }) {
  const ref = useRef<HTMLDialogElement>(null);
  const done = (ok: boolean) => {
    store.set(null);
    req.resolve(ok);
  };
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const danger = req.tone !== "default";
  return (
    <Modal dialogRef={ref} title={req.title} onCancel={() => done(false)} icon={danger ? <AlertTriangle className="h-5 w-5" aria-hidden="true" /> : undefined}>
      {req.body && <div className="mt-2 text-sm text-ink-2">{req.body}</div>}
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={() => done(false)} autoFocus>
          Cancel
        </Button>
        <Button onClick={() => done(true)} className={danger ? "bg-danger hover:bg-[#8f1e18]" : undefined}>
          {req.confirmLabel ?? "Confirm"}
        </Button>
      </div>
    </Modal>
  );
}

/** Centered modal dialog on the native <dialog> element. */
export function Modal({
  dialogRef,
  title,
  icon,
  onCancel,
  children,
  wide,
}: {
  dialogRef: React.RefObject<HTMLDialogElement | null>;
  title: string;
  icon?: ReactNode;
  onCancel: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="modal-title"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClick={(e) => e.target === e.currentTarget && onCancel()}
      className={`m-auto w-[calc(100%-2rem)] ${wide ? "max-w-xl" : "max-w-md"} rounded-lg bg-paper p-0 text-ink shadow-pop backdrop:bg-ink/40 open:animate-fade-in`}
    >
      <div className="p-6">
        <div className="flex items-start gap-3">
          {icon && <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#fbeceb] text-danger">{icon}</span>}
          <h2 id="modal-title" className="pt-1.5 text-lg font-medium leading-snug">
            {title}
          </h2>
        </div>
        {children}
      </div>
    </dialog>
  );
}
