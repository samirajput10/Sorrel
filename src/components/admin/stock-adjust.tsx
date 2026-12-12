"use client";

import { useEffect, useRef, useState, useTransition } from "react";

import { adjustStockAction } from "@/actions/admin/inventory";
import { Button } from "@/components/ui/button";
import { controlClass, Field } from "@/components/ui/field";
import { toast } from "@/lib/client/toast";

import { Modal } from "./confirm";

const REASONS = [
  { value: "restock", label: "Restock (received goods)" },
  { value: "correction", label: "Correction (stock count)" },
  { value: "damaged", label: "Damaged or lost" },
  { value: "adjustment", label: "Other adjustment" },
];

/** Button + dialog to add, remove or set stock for one variant. */
export function StockAdjust({ productId, variantKey, label, stock }: { productId: string; variantKey: string; label: string; stock: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)} aria-label={`Adjust stock for ${label}`}>
        Adjust
      </Button>
      {open && <AdjustDialog productId={productId} variantKey={variantKey} label={label} stock={stock} onClose={() => setOpen(false)} />}
    </>
  );
}

function AdjustDialog({ productId, variantKey, label, stock, onClose }: { productId: string; variantKey: string; label: string; stock: number; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  const [mode, setMode] = useState<"add" | "remove" | "set">("add");
  const [qty, setQty] = useState("");
  const [reason, setReason] = useState("restock");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [pending, start] = useTransition();

  const n = Number(qty);
  const valid = qty !== "" && Number.isInteger(n) && n >= 0;
  const after = !valid ? null : mode === "add" ? stock + n : mode === "remove" ? stock - n : n;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const res = await adjustStockAction(productId, variantKey, { mode, quantity: qty, reason, note });
      toast(res.message ?? "Saved", { tone: res.ok ? "success" : "error" });
      if (res.ok) onClose();
      else setErrors(res.errors ?? {});
    });
  };

  return (
    <Modal dialogRef={ref} title={`Adjust stock — ${label}`} onCancel={onClose}>
      <form onSubmit={submit} noValidate className="mt-4 space-y-4">
        <p className="text-sm text-muted">
          Currently <span className="font-medium text-ink tabular-nums">{stock}</span> in stock.
        </p>
        <fieldset className="grid grid-cols-3 gap-1 rounded-full border border-line-strong p-1 text-sm">
          <legend className="sr-only">Change</legend>
          {(
            [
              ["add", "Add"],
              ["remove", "Remove"],
              ["set", "Set to"],
            ] as const
          ).map(([v, l]) => (
            <label key={v} className={`cursor-pointer rounded-full py-1.5 text-center ${mode === v ? "bg-ink text-paper" : "hover:bg-paper-2"}`}>
              <input type="radio" name="mode" value={v} checked={mode === v} onChange={() => setMode(v)} className="sr-only" />
              {l}
            </label>
          ))}
        </fieldset>
        <Field id="adj-qty" label={mode === "set" ? "New stock level" : "Quantity"} error={errors.quantity} hint={after !== null ? (after < 0 ? "More than is in stock." : `Stock after: ${after}`) : undefined}>
          <input
            id="adj-qty"
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            aria-invalid={errors.quantity ? true : undefined}
            className={controlClass(!!errors.quantity, "h-11")}
            autoFocus
          />
        </Field>
        <Field id="adj-reason" label="Reason" error={errors.reason}>
          <select id="adj-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={controlClass(false, "h-11")}>
            {REASONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </Field>
        <Field id="adj-note" label="Note" optional>
          <input id="adj-note" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="e.g. PO #1042" className={controlClass(false, "h-11")} />
        </Field>
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending || !valid || (after !== null && after < 0) || (mode !== "set" && n === 0)}>
            {pending ? "Saving…" : "Save"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
