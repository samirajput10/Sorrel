import { Boxes, History } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";

import { ClearFilters, FilterForm, SearchField, SelectField } from "@/components/admin/filter-form";
import { StockAdjust } from "@/components/admin/stock-adjust";
import { Card, Empty, PageHeader, PageSkeleton, Pagination, Pill, StatCard, td, th, withParams } from "@/components/admin/ui";
import { cn } from "@/components/ui/cn";
import { dateTime } from "@/lib/admin-format";
import { requireAdmin } from "@/lib/server/auth";
import type { StockReason } from "@/lib/server/db";
import { listMovements, variantRows } from "@/lib/server/data/inventory";
import { storeTimezone } from "@/lib/server/store";

export const metadata: Metadata = { title: "Inventory" };

type SP = Record<string, string | string[] | undefined>;

const REASON_LABEL: Record<StockReason, string> = {
  order: "Order",
  cancellation: "Cancellation",
  refund: "Refund",
  restock: "Restock",
  adjustment: "Adjustment",
  correction: "Correction",
  damaged: "Damaged / lost",
  initial: "Initial stock",
};

const PER_PAGE = 30;

async function Inventory({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin("inventory:edit", "/admin/inventory");
  const sp = await searchParams;
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : (sp[k] as string | undefined))?.slice(0, 100);
  const view = one("view") === "history" ? "history" : "stock";

  const tab = (v: "stock" | "history", label: string, Icon: typeof Boxes) => (
    <Link
      href={v === "stock" ? "/admin/inventory" : "/admin/inventory?view=history"}
      aria-current={view === v ? "page" : undefined}
      className={cn("inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm", view === v ? "bg-ink text-paper" : "text-ink-2 hover:bg-paper-2")}
    >
      <Icon className="h-4 w-4" aria-hidden="true" /> {label}
    </Link>
  );

  const rows = await variantRows();
  const active = rows.filter((r) => r.status === "active");
  const lowN = active.filter((r) => r.level === "low").length;
  const outN = active.filter((r) => r.level === "out").length;
  const units = rows.reduce((n, r) => n + r.stock, 0);

  return (
    <>
      <PageHeader title="Inventory" description="Stock goes down automatically when an order is placed and back up when you cancel or refund with restocking." />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Units in stock" value={units.toLocaleString()} hint={`${rows.length} variants`} />
        <StatCard label="Low stock" value={lowN} hint="Active variants at or under their alert level" href="/admin/inventory?level=low" tone={lowN ? "warn" : undefined} />
        <StatCard label="Sold out" value={outN} hint="Active variants with no stock" href="/admin/inventory?level=out" tone={outN ? "warn" : undefined} />
        <StatCard label="Stock history" value="View" hint="Every change, with who and why" href="/admin/inventory?view=history" />
      </div>
      <nav aria-label="Inventory views" className="mb-4 flex gap-1">
        {tab("stock", "Stock levels", Boxes)}
        {tab("history", "History", History)}
      </nav>
      {view === "stock" ? <StockTable rows={rows} one={one} /> : <HistoryTable one={one} />}
    </>
  );
}

function StockTable({ rows, one }: { rows: Awaited<ReturnType<typeof variantRows>>; one: (k: string) => string | undefined }) {
  const q = one("q")?.trim().toLowerCase() ?? "";
  const level = ["attention", "low", "out", "ok"].includes(one("level") ?? "") ? one("level")! : "";
  const status = one("status") === "active" || one("status") === "draft" ? one("status")! : "";
  const sort = one("sort") === "name" ? "name" : "stock";
  let list = rows.filter(
    (r) =>
      (!q || r.name.toLowerCase().includes(q) || r.sku.toLowerCase().includes(q) || r.label.toLowerCase().includes(q)) &&
      (!status || r.status === status) &&
      (!level || (level === "attention" ? r.level !== "ok" : r.level === level)),
  );
  list = sort === "stock" ? [...list].sort((a, b) => a.stock - b.stock || a.name.localeCompare(b.name)) : list;
  const params: Record<string, string> = {};
  if (q) params.q = q;
  if (level) params.level = level;
  if (status) params.status = status;
  if (sort !== "stock") params.sort = sort;
  const filtered = !!(q || level || status);
  const pageCount = Math.max(1, Math.ceil(list.length / PER_PAGE));
  const page = Math.min(Math.max(1, Number(one("page")) || 1), pageCount);
  const shown = list.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  return (
    <Card bodyClassName="p-0">
      <div className="border-b border-line p-4">
        <FilterForm action="/admin/inventory">
          <SearchField defaultValue={q} placeholder="Product, SKU or variant…" label="Search inventory" />
          <SelectField
            name="level"
            label="Stock level"
            defaultValue={level}
            options={[
              { value: "", label: "All levels" },
              { value: "attention", label: "Needs attention" },
              { value: "low", label: "Low" },
              { value: "out", label: "Sold out" },
              { value: "ok", label: "In stock" },
            ]}
          />
          <SelectField
            name="status"
            label="Product status"
            defaultValue={status}
            options={[
              { value: "", label: "Any status" },
              { value: "active", label: "Active" },
              { value: "draft", label: "Draft" },
            ]}
          />
          <SelectField
            name="sort"
            label="Sort"
            defaultValue={sort === "stock" ? "" : sort}
            options={[
              { value: "", label: "Lowest stock first" },
              { value: "name", label: "Product name" },
            ]}
          />
          <ClearFilters href="/admin/inventory" show={filtered} />
        </FilterForm>
      </div>
      {shown.length ? (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead>
                <tr>
                  <th className={th}>Product</th>
                  <th className={th}>Variant</th>
                  <th className={th}>Level</th>
                  <th className={`${th} text-right`}>In stock</th>
                  <th className={`${th} text-right`}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={`${r.productId}:${r.key}`} className="hover:bg-paper">
                    <td className={td}>
                      <div className="flex items-center gap-3">
                        <span className="relative h-11 w-9 shrink-0 overflow-hidden rounded-sm bg-photo">
                          {r.image && <Image src={r.image} alt="" fill sizes="36px" quality={60} className="object-cover" />}
                        </span>
                        <span className="min-w-0">
                          <Link href={`/admin/products/${r.productId}`} className="font-medium underline-offset-4 hover:underline">
                            {r.name}
                          </Link>
                          <span className="block text-xs text-muted">
                            {r.sku}
                            {r.status === "draft" ? " · Draft" : ""}
                          </span>
                        </span>
                      </div>
                    </td>
                    <td className={`${td} text-ink-2`}>{r.label}</td>
                    <td className={td}>
                      {r.level === "out" ? (
                        <Pill className="bg-[#fbeceb] text-danger">Sold out</Pill>
                      ) : r.level === "low" ? (
                        <Pill className="bg-clay-soft text-clay">Low (≤ {r.threshold})</Pill>
                      ) : (
                        <Pill className="bg-[#e3eee6] text-success">In stock</Pill>
                      )}
                    </td>
                    <td className={`${td} text-right font-medium tabular-nums`}>{r.stock}</td>
                    <td className={`${td} text-right`}>
                      <StockAdjust productId={r.productId} variantKey={r.key} label={`${r.name} · ${r.label}`} stock={r.stock} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pageCount={pageCount} total={list.length} perPage={PER_PAGE} href={(p) => withParams("/admin/inventory", params, { page: p })} />
        </>
      ) : (
        <Empty icon={<Boxes className="h-5 w-5" aria-hidden="true" />} title={filtered ? "Nothing matches these filters" : "No products yet"}>
          {filtered ? "Try a different search or clear the filters." : "Add products to track their stock here."}
        </Empty>
      )}
    </Card>
  );
}

async function HistoryTable({ one }: { one: (k: string) => string | undefined }) {
  const tz = storeTimezone();
  const reason = one("reason") && one("reason")! in REASON_LABEL ? (one("reason") as StockReason) : undefined;
  const productId = one("product") && /^p[_A-Za-z0-9]{2,40}$/.test(one("product")!) ? one("product") : undefined;
  const res = await listMovements({ reason, productId, page: Number(one("page")) || 1, perPage: 40 });
  const params: Record<string, string> = { view: "history" };
  if (reason) params.reason = reason;
  if (productId) params.product = productId;

  return (
    <Card bodyClassName="p-0">
      <div className="border-b border-line p-4">
        <FilterForm action="/admin/inventory">
          <input type="hidden" name="view" value="history" />
          {productId && <input type="hidden" name="product" value={productId} />}
          <SelectField name="reason" label="Reason" defaultValue={reason} options={[{ value: "", label: "All reasons" }, ...Object.entries(REASON_LABEL).map(([value, label]) => ({ value, label }))]} />
          <ClearFilters href="/admin/inventory?view=history" show={!!(reason || productId)} />
        </FilterForm>
        {productId && res.items[0] && <p className="mt-2 text-sm text-muted">Showing changes for {res.items[0].productName}.</p>}
      </div>
      {res.items.length ? (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr>
                  <th className={th}>When</th>
                  <th className={th}>Product</th>
                  <th className={th}>Reason</th>
                  <th className={`${th} text-right`}>Change</th>
                  <th className={`${th} text-right`}>After</th>
                  <th className={th}>By</th>
                </tr>
              </thead>
              <tbody>
                {res.items.map((m) => (
                  <tr key={m.id}>
                    <td className={`${td} whitespace-nowrap text-ink-2`}>{dateTime(m.at, tz)}</td>
                    <td className={td}>
                      <Link href={withParams("/admin/inventory", { view: "history" }, { product: m.productId })} className="font-medium underline-offset-4 hover:underline">
                        {m.productName}
                      </Link>
                      <span className="block text-xs text-muted">
                        {m.variantLabel} · {m.sku}
                      </span>
                    </td>
                    <td className={td}>
                      {REASON_LABEL[m.reason] ?? m.reason}
                      {m.orderNumber && m.orderId && (
                        <Link href={`/admin/orders/${m.orderId}`} className="ml-1 text-xs underline underline-offset-4">
                          #{m.orderNumber}
                        </Link>
                      )}
                      {m.note && <span className="block text-xs text-muted">{m.note}</span>}
                    </td>
                    <td className={cn(td, "text-right font-medium tabular-nums", m.delta > 0 ? "text-success" : "text-danger")}>{m.delta > 0 ? `+${m.delta}` : m.delta}</td>
                    <td className={`${td} text-right tabular-nums`}>{m.after}</td>
                    <td className={`${td} text-ink-2`}>{m.by}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={res.page} pageCount={res.pageCount} total={res.total} perPage={res.perPage} href={(p) => withParams("/admin/inventory", params, { page: p })} />
        </>
      ) : (
        <Empty icon={<History className="h-5 w-5" aria-hidden="true" />} title="No stock changes yet">
          Orders, cancellations, refunds and manual adjustments appear here.
        </Empty>
      )}
    </Card>
  );
}

export default function Page(props: PageProps<"/admin/inventory">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Inventory searchParams={props.searchParams} />
    </Suspense>
  );
}
