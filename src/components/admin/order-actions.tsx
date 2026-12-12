"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";

import { addOrderNoteAction, cancelOrderAction, markPaidAction, refundOrderAction, setOrderStatusAction, setTrackingAction } from "@/actions/admin/orders";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/client/toast";
import { NEXT_STATUSES, STATUS_LABEL, type OrderStatus } from "@/lib/orders";

import { confirmAction, Modal } from "./confirm";

type Result = { ok: boolean; message?: string };

function useRun() {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<Result>, after?: () => void) =>
    start(async () => {
      const res = await fn();
      toast(res.message ?? (res.ok ? "Saved" : "Something went wrong"), { tone: res.ok ? "success" : "error" });
      if (res.ok) after?.();
    });
  return [pending, run] as const;
}

const input = "h-10 w-full rounded-md border border-line-strong bg-white px-3 text-sm focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/10";

export interface OrderActionProps {
  id: string;
  number: string;
  status: OrderStatus;
  paymentStatus: string;
  method: "card" | "cod";
  total: number;
  refundable: number;
  items: { index: number; name: string; variant: string; quantity: number; restockable: number }[];
  tracking?: { carrier: string; number: string };
  canEdit: boolean;
  canRefund: boolean;
}

export function OrderActions(p: OrderActionProps) {
  const [pending, run] = useRun();
  const [modal, setModal] = useState<null | "cancel" | "refund">(null);
  const forward = NEXT_STATUSES[p.status].filter((s) => s !== "cancelled");
  const canCancel = NEXT_STATUSES[p.status].includes("cancelled");

  if (!p.canEdit) return <p className="text-sm text-muted">Your role can view orders but not change them.</p>;

  const advance = async (to: OrderStatus) => {
    const codNote = to === "delivered" && p.method === "cod" && p.paymentStatus === "unpaid" ? " The pay-on-delivery payment will be recorded as collected." : "";
    const ok = await confirmAction({
      title: `Mark order ${p.number} as ${STATUS_LABEL[to].toLowerCase()}?`,
      body: `Status changes move forward only and are recorded in the order history.${codNote}`,
      confirmLabel: `Mark ${STATUS_LABEL[to].toLowerCase()}`,
      tone: "default",
    });
    if (ok) run(() => setOrderStatusAction(p.id, to));
  };

  return (
    <div className="space-y-5">
      {(forward.length > 0 || canCancel || (p.paymentStatus === "unpaid" && p.status !== "cancelled")) && (
        <div className="flex flex-wrap gap-2">
          {forward.map((s) => (
            <Button key={s} size="sm" onClick={() => advance(s)} disabled={pending}>
              Mark {STATUS_LABEL[s].toLowerCase()}
            </Button>
          ))}
          {p.paymentStatus === "unpaid" && p.status !== "cancelled" && (
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={async () => {
                if (await confirmAction({ title: "Record payment as received?", body: "Use this when a pay-on-delivery payment has been collected. It counts as revenue from now.", confirmLabel: "Mark paid", tone: "default" })) {
                  run(() => markPaidAction(p.id));
                }
              }}
            >
              Mark paid
            </Button>
          )}
          {canCancel && (
            <Button size="sm" variant="outline" className="border-[#e3b7b2] text-danger hover:border-danger hover:bg-[#fbeceb]" onClick={() => setModal("cancel")} disabled={pending}>
              Cancel order
            </Button>
          )}
        </div>
      )}
      {p.canRefund && p.refundable > 0 && p.status !== "cancelled" && ["paid", "partially_refunded"].includes(p.paymentStatus) && (
        <Button size="sm" variant="outline" onClick={() => setModal("refund")} disabled={pending}>
          Issue refund
        </Button>
      )}
      {!forward.length && !canCancel && p.status !== "cancelled" && p.paymentStatus !== "unpaid" && <p className="text-sm text-muted">This order is complete. You can still add notes or refunds.</p>}

      {p.status !== "cancelled" && <TrackingForm {...p} />}
      <NoteForm id={p.id} />

      {modal === "cancel" && <CancelDialog {...p} onClose={() => setModal(null)} />}
      {modal === "refund" && <RefundDialog {...p} onClose={() => setModal(null)} />}
    </div>
  );
}

function TrackingForm({ id, tracking }: OrderActionProps) {
  const [pending, run] = useRun();
  const [carrier, setCarrier] = useState(tracking?.carrier ?? "");
  const [num, setNum] = useState(tracking?.number ?? "");
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => setTrackingAction(id, carrier, num));
      }}
    >
      <p className="text-sm font-medium">Tracking</p>
      <div className="grid grid-cols-[1fr_1.4fr] gap-2">
        <label>
          <span className="sr-only">Carrier</span>
          <input className={input} placeholder="Carrier (e.g. UPS)" value={carrier} onChange={(e) => setCarrier(e.target.value)} maxLength={40} required />
        </label>
        <label>
          <span className="sr-only">Tracking number</span>
          <input className={input} placeholder="Tracking number" value={num} onChange={(e) => setNum(e.target.value)} maxLength={60} required />
        </label>
      </div>
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        {pending ? "Saving…" : tracking ? "Update tracking" : "Save tracking"}
      </Button>
    </form>
  );
}

function NoteForm({ id }: { id: string }) {
  const [pending, run] = useRun();
  const ref = useRef<HTMLTextAreaElement>(null);
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        const v = ref.current?.value ?? "";
        run(() => addOrderNoteAction(id, v), () => ref.current && (ref.current.value = ""));
      }}
    >
      <label htmlFor="order-note" className="text-sm font-medium">
        Internal note
      </label>
      <textarea id="order-note" ref={ref} rows={2} maxLength={1000} required className="block w-full rounded-md border border-line-strong bg-white px-3 py-2 text-sm focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/10" placeholder="Only visible to staff" />
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        {pending ? "Adding…" : "Add note"}
      </Button>
    </form>
  );
}

/** A modal that opens as soon as it mounts. */
function useDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);
  return ref;
}

function CancelDialog({ id, number, paymentStatus, total, onClose }: OrderActionProps & { onClose: () => void }) {
  const ref = useDialog();
  const [pending, run] = useRun();
  const [reason, setReason] = useState("");
  const [restock, setRestock] = useState(true);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(() => cancelOrderAction(id, reason, restock), onClose);
  };
  return (
    <Modal dialogRef={ref} title={`Cancel order ${number}?`} onCancel={onClose}>
      <form onSubmit={submit} className="mt-3 space-y-4 text-sm">
        <p className="text-ink-2">
          {paymentStatus === "unpaid"
            ? "Nothing has been paid, so the payment will be voided."
            : `The customer will be refunded ${(total / 100).toLocaleString("en-US", { style: "currency", currency: "USD" })} (minus anything already refunded) and the order is removed from sales figures.`}{" "}
          This can&apos;t be undone.
        </p>
        <label className="block">
          <span className="mb-1 block font-medium">Reason</span>
          <input className={input} value={reason} onChange={(e) => setReason(e.target.value)} required minLength={3} maxLength={300} placeholder="e.g. Customer request" autoFocus />
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} className="h-4 w-4 accent-ink" />
          Return the items to stock
        </label>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose}>
            Keep order
          </Button>
          <Button type="submit" disabled={pending} className="bg-danger hover:bg-[#8f1e18]">
            {pending ? "Cancelling…" : "Cancel order"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function RefundDialog({ id, number, refundable, items, onClose }: OrderActionProps & { onClose: () => void }) {
  const ref = useDialog();
  const [pending, run] = useRun();
  const [amount, setAmount] = useState((refundable / 100).toFixed(2));
  const [reason, setReason] = useState("");
  const [qty, setQty] = useState<Record<number, number>>({});
  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(
      () => refundOrderAction(id, { amount, reason, restock: Object.entries(qty).map(([index, q]) => ({ index: Number(index), qty: q })) }),
      onClose,
    );
  };
  return (
    <Modal dialogRef={ref} title={`Refund order ${number}`} onCancel={onClose} wide>
      <form onSubmit={submit} className="mt-3 space-y-4 text-sm">
        <p className="text-ink-2">
          Up to {(refundable / 100).toLocaleString("en-US", { style: "currency", currency: "USD" })} can be refunded. Refunds reduce net revenue on the day they are issued. Payments run in test mode, so no money moves.
        </p>
        <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
          <label className="block">
            <span className="mb-1 block font-medium">Amount (USD)</span>
            <input className={input} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} required pattern="\d+(\.\d{1,2})?" />
          </label>
          <label className="block">
            <span className="mb-1 block font-medium">Reason</span>
            <input className={input} value={reason} onChange={(e) => setReason(e.target.value)} required minLength={3} maxLength={300} placeholder="e.g. Damaged in transit" />
          </label>
        </div>
        {items.some((i) => i.restockable > 0) && (
          <fieldset>
            <legend className="mb-2 font-medium">Return items to stock (optional)</legend>
            <ul className="divide-y divide-line rounded-md border border-line">
              {items.map((i) => (
                <li key={i.index} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span className="min-w-0">
                    <span className="block truncate">{i.name}</span>
                    <span className="block text-xs text-muted">{i.variant}</span>
                  </span>
                  <label className="flex shrink-0 items-center gap-2 text-xs text-muted">
                    Restock
                    <input
                      type="number"
                      min={0}
                      max={i.restockable}
                      value={qty[i.index] ?? 0}
                      disabled={i.restockable === 0}
                      onChange={(e) => setQty((q) => ({ ...q, [i.index]: Math.max(0, Math.min(i.restockable, Math.floor(Number(e.target.value) || 0))) }))}
                      className="h-9 w-16 rounded-md border border-line-strong bg-white px-2 text-sm text-ink"
                      aria-label={`Units of ${i.name} to restock`}
                    />
                    of {i.restockable}
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Refunding…" : "Issue refund"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
