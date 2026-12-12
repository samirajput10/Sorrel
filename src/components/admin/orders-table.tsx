"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

import { bulkOrderStatusAction } from "@/actions/admin/orders";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/client/toast";
import type { OrderStatus, PaymentStatus } from "@/lib/orders";

import { confirmAction } from "./confirm";
import { Checkbox, useSelection } from "./selection";
import { PaymentBadge, StatusBadge, td, th } from "./ui";

export interface OrderRow {
  id: string;
  number: string;
  customer: string;
  email: string;
  placed: string;
  items: string;
  itemCount: number;
  total: string;
  method: string;
  status: OrderStatus;
  payment: PaymentStatus;
}

export function OrdersTable({ rows, canEdit }: { rows: OrderRow[]; canEdit: boolean }) {
  const sel = useSelection(rows.map((r) => r.id));
  const [bulk, setBulk] = useState("processing");
  const [pending, start] = useTransition();

  const apply = async () => {
    const n = sel.selected.size;
    const ok = await confirmAction({ title: `Mark ${n} order${n === 1 ? "" : "s"} as ${bulk}?`, body: "Orders whose current status doesn't allow this step are skipped.", confirmLabel: `Mark ${bulk}`, tone: "default" });
    if (!ok) return;
    start(async () => {
      const res = await bulkOrderStatusAction([...sel.selected], bulk);
      toast(res.message ?? (res.ok ? "Done" : "Failed"), { tone: res.ok ? "success" : "error" });
      if (res.ok) sel.clear();
    });
  };

  return (
    <>
      {canEdit && sel.selected.size > 0 && (
        <div className="sticky top-14 z-20 flex flex-wrap items-center gap-3 border-b border-line bg-paper-2 px-5 py-3 text-sm lg:top-0" role="region" aria-label="Bulk actions">
          <span className="font-medium">{sel.selected.size} selected</span>
          <label className="flex items-center gap-2">
            <span className="sr-only">New status</span>
            <select value={bulk} onChange={(e) => setBulk(e.target.value)} className="h-9 rounded-md border border-line-strong bg-white px-2 text-sm">
              <option value="processing">Processing</option>
              <option value="shipped">Shipped</option>
              <option value="delivered">Delivered</option>
            </select>
          </label>
          <Button size="sm" onClick={apply} disabled={pending}>
            {pending ? "Updating…" : "Update status"}
          </Button>
          <button type="button" onClick={sel.clear} className="text-sm text-muted underline-offset-4 hover:underline">
            Clear selection
          </button>
        </div>
      )}
      <div className={`overflow-x-auto transition-opacity ${pending ? "opacity-60" : ""}`}>
        <table className="w-full min-w-[860px] border-collapse text-left text-sm">
          <thead>
            <tr>
              {canEdit && (
                <th className={`${th} w-10`}>
                  <Checkbox checked={sel.all} indeterminate={sel.some} onChange={sel.toggleAll} label="Select all orders on this page" />
                </th>
              )}
              <th className={th}>Order</th>
              <th className={th}>Customer</th>
              <th className={th}>Products</th>
              <th className={th}>Date</th>
              <th className={th}>Payment method</th>
              <th className={th}>Payment</th>
              <th className={th}>Status</th>
              <th className={`${th} text-right`}>Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={sel.selected.has(r.id) ? "bg-paper-2" : "hover:bg-paper"}>
                {canEdit && (
                  <td className={td}>
                    <Checkbox checked={sel.selected.has(r.id)} onChange={() => sel.toggle(r.id)} label={`Select order ${r.number}`} />
                  </td>
                )}
                <td className={td}>
                  <Link href={`/admin/orders/${r.id}`} className="font-medium underline-offset-4 hover:underline">
                    {r.number}
                  </Link>
                </td>
                <td className={td}>
                  <span className="block">{r.customer}</span>
                  <span className="block text-xs text-muted">{r.email}</span>
                </td>
                <td className={`${td} max-w-[220px]`}>
                  <span className="block truncate" title={r.items}>
                    {r.items}
                  </span>
                  <span className="block text-xs text-muted">
                    {r.itemCount} item{r.itemCount === 1 ? "" : "s"}
                  </span>
                </td>
                <td className={`${td} whitespace-nowrap text-muted`}>{r.placed}</td>
                <td className={`${td} whitespace-nowrap`}>{r.method}</td>
                <td className={td}>
                  <PaymentBadge status={r.payment} />
                </td>
                <td className={td}>
                  <StatusBadge status={r.status} />
                </td>
                <td className={`${td} text-right tabular-nums`}>{r.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
