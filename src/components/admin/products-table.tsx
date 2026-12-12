"use client";

import { Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useTransition } from "react";

import { assignProductsAction } from "@/actions/admin/categories";
import { deleteProductsAction, setProductsFeaturedAction, setProductsStatusAction } from "@/actions/admin/products";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/client/toast";

import { confirmAction } from "./confirm";
import { Checkbox, useSelection } from "./selection";
import { Pill, td, th } from "./ui";

export interface ProductRow {
  id: string;
  name: string;
  sku: string;
  image?: string;
  category: string;
  price: string;
  compareAt?: string;
  stock: number;
  stockLevel: "ok" | "low" | "out";
  variants: number;
  status: "active" | "draft";
  featured: boolean;
}

export function ProductsTable({ rows, canDelete, categories }: { rows: ProductRow[]; canDelete: boolean; categories: { slug: string; name: string }[] }) {
  const sel = useSelection(rows.map((r) => r.id));
  const [pending, start] = useTransition();
  const n = sel.selected.size;
  const names = rows.filter((r) => sel.selected.has(r.id)).map((r) => r.name);

  const run = (fn: () => Promise<{ ok: boolean; message?: string }>) =>
    start(async () => {
      const res = await fn();
      toast(res.message ?? (res.ok ? "Done" : "Failed"), { tone: res.ok ? "success" : "error" });
      if (res.ok) sel.clear();
    });

  const remove = async () => {
    const ok = await confirmAction({
      title: `Delete ${n} product${n === 1 ? "" : "s"}?`,
      body: (
        <>
          <p>
            {names.slice(0, 5).join(", ")}
            {names.length > 5 ? ` and ${names.length - 5} more` : ""} will be removed from the store and the admin. Past orders keep their details. This
            can&apos;t be undone — to hide a product temporarily, set it to draft instead.
          </p>
        </>
      ),
      confirmLabel: `Delete ${n === 1 ? "product" : `${n} products`}`,
    });
    if (ok) run(() => deleteProductsAction([...sel.selected]));
  };

  const status = async (s: "active" | "draft") => {
    const ok = await confirmAction({
      title: s === "active" ? `Publish ${n} product${n === 1 ? "" : "s"}?` : `Move ${n} product${n === 1 ? "" : "s"} to drafts?`,
      body: s === "active" ? "They will appear in the store straight away. Products without images are skipped." : "They will be hidden from the store until published again.",
      confirmLabel: s === "active" ? "Publish" : "Move to drafts",
      tone: s === "active" ? "default" : "danger",
    });
    if (ok) run(() => setProductsStatusAction([...sel.selected], s));
  };

  const moveTo = async (slug: string) => {
    const target = categories.find((c) => c.slug === slug);
    if (!target) return;
    const ok = await confirmAction({
      title: `Move ${n} product${n === 1 ? "" : "s"} to ${target.name}?`,
      body: "They will be listed under the new category in the store straight away.",
      confirmLabel: "Move products",
      tone: "default",
    });
    if (ok) run(() => assignProductsAction([...sel.selected], slug));
  };

  return (
    <>
      {n > 0 && (
        <div className="sticky top-14 z-20 flex flex-wrap items-center gap-2 border-b border-line bg-paper-2 px-5 py-3 text-sm lg:top-0" role="region" aria-label="Bulk actions">
          <span className="mr-2 font-medium">{n} selected</span>
          <Button size="sm" variant="outline" onClick={() => status("active")} disabled={pending}>
            Publish
          </Button>
          <Button size="sm" variant="outline" onClick={() => status("draft")} disabled={pending}>
            Set to draft
          </Button>
          <Button size="sm" variant="outline" onClick={() => run(() => setProductsFeaturedAction([...sel.selected], true))} disabled={pending}>
            Feature
          </Button>
          <Button size="sm" variant="outline" onClick={() => run(() => setProductsFeaturedAction([...sel.selected], false))} disabled={pending}>
            Unfeature
          </Button>
          <label className="sr-only" htmlFor="bulk-category">
            Move selected products to category
          </label>
          <select
            id="bulk-category"
            value=""
            disabled={pending}
            onChange={(e) => moveTo(e.target.value)}
            className="h-9 rounded-full border border-line-strong bg-white px-3 text-sm"
          >
            <option value="">Move to category…</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
          {canDelete && (
            <Button size="sm" variant="outline" className="border-[#e3b7b2] text-danger hover:border-danger hover:bg-[#fbeceb]" onClick={remove} disabled={pending}>
              Delete
            </Button>
          )}
          <button type="button" onClick={sel.clear} className="ml-1 text-sm text-muted underline-offset-4 hover:underline">
            Clear
          </button>
        </div>
      )}
      <div className={`overflow-x-auto transition-opacity ${pending ? "opacity-60" : ""}`}>
        <table className="w-full min-w-[860px] border-collapse text-left text-sm">
          <thead>
            <tr>
              <th className={`${th} w-10`}>
                <Checkbox checked={sel.all} indeterminate={sel.some} onChange={sel.toggleAll} label="Select all products on this page" />
              </th>
              <th className={th}>Product</th>
              <th className={th}>Status</th>
              <th className={th}>Category</th>
              <th className={`${th} text-right`}>Price</th>
              <th className={`${th} text-right`}>Stock</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={sel.selected.has(r.id) ? "bg-paper-2" : "hover:bg-paper"}>
                <td className={td}>
                  <Checkbox checked={sel.selected.has(r.id)} onChange={() => sel.toggle(r.id)} label={`Select ${r.name}`} />
                </td>
                <td className={td}>
                  <div className="flex items-center gap-3">
                    <span className="relative h-12 w-10 shrink-0 overflow-hidden rounded-sm bg-photo">
                      {r.image && <Image src={r.image} alt="" fill sizes="40px" quality={70} className="object-cover" />}
                    </span>
                    <span className="min-w-0">
                      <Link href={`/admin/products/${r.id}`} className="flex items-center gap-1.5 font-medium underline-offset-4 hover:underline">
                        {r.name}
                        {r.featured && (
                          <Star className="h-3.5 w-3.5 fill-star text-star" aria-label="Featured" />
                        )}
                      </Link>
                      <span className="block text-xs text-muted">
                        {r.sku} · {r.variants} variant{r.variants === 1 ? "" : "s"}
                      </span>
                    </span>
                  </div>
                </td>
                <td className={td}>{r.status === "active" ? <Pill className="bg-[#e3eee6] text-success">Active</Pill> : <Pill className="bg-stone text-ink-2">Draft</Pill>}</td>
                <td className={`${td} text-ink-2`}>{r.category}</td>
                <td className={`${td} text-right tabular-nums`}>
                  {r.price}
                  {r.compareAt && <span className="block text-xs text-muted line-through">{r.compareAt}</span>}
                </td>
                <td className={`${td} text-right tabular-nums`}>
                  <span className={r.stockLevel === "out" ? "font-medium text-danger" : r.stockLevel === "low" ? "font-medium text-clay" : undefined}>{r.stock}</span>
                  {r.stockLevel !== "ok" && <span className="block text-xs text-muted">{r.stockLevel === "out" ? (r.stock ? "Variant sold out" : "Sold out") : "Low"}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
