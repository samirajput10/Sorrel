import { Download, ShoppingBag } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { ClearFilters, DateField, FilterForm, SearchField, SelectField } from "@/components/admin/filter-form";
import { OrdersTable } from "@/components/admin/orders-table";
import { Card, Empty, PageHeader, PageSkeleton, Pagination, withParams } from "@/components/admin/ui";
import { dateTime, money } from "@/lib/admin-format";
import { ORDER_STATUSES, PAYMENT_LABEL, PAYMENT_STATUSES, STATUS_LABEL } from "@/lib/orders";
import { can, requireAdmin } from "@/lib/server/auth";
import { adminListOrders } from "@/lib/server/data/orders";
import { parseOrderQuery } from "@/lib/server/order-query";
import { storeTimezone } from "@/lib/server/store";

export const metadata: Metadata = { title: "Orders" };

type SP = Record<string, string | string[] | undefined>;

async function Orders({ searchParams }: { searchParams: Promise<SP> }) {
  const admin = await requireAdmin("orders:view", "/admin/orders");
  const tz = storeTimezone();
  const { q, params } = parseOrderQuery(await searchParams);
  const res = await adminListOrders(q, tz);
  const filtered = Object.keys(params).some((k) => k !== "sort");
  const exportHref = withParams("/api/admin/orders-export", params, {});

  const rows = res.items.map((o) => ({
    id: o.id,
    number: o.number,
    customer: o.customerName ?? `${o.shippingAddress.firstName} ${o.shippingAddress.lastName}`,
    email: o.email,
    placed: dateTime(o.createdAt, tz),
    items: o.items.map((i) => `${i.quantity}× ${i.name}`).join(", "),
    itemCount: o.items.reduce((s, i) => s + i.quantity, 0),
    total: money(o.total),
    method: o.payment.method === "card" ? `Card${o.payment.last4 ? ` ·· ${o.payment.last4}` : ""}` : "Pay on delivery",
    status: o.status,
    payment: o.payment.status,
  }));

  return (
    <>
      <PageHeader
        title="Orders"
        description={`${res.total.toLocaleString()} ${filtered ? "matching" : "in total"} · dates in ${tz.replace(/_/g, " ")}`}
        actions={
          <a href={exportHref} className="inline-flex h-9 items-center gap-2 rounded-full border border-line-strong bg-white px-4 text-sm font-medium hover:border-ink">
            <Download className="h-4 w-4" aria-hidden="true" /> Export CSV
          </a>
        }
      />
      <Card bodyClassName="p-0">
        <div className="border-b border-line p-4">
          <FilterForm action="/admin/orders">
            <SearchField defaultValue={q.q} placeholder="Order number, email, name, postcode…" label="Search orders" />
            <SelectField name="status" label="Status" defaultValue={q.status} options={[{ value: "", label: "All statuses" }, ...ORDER_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))]} />
            <SelectField name="payment" label="Payment" defaultValue={q.payment} options={[{ value: "", label: "All payments" }, ...PAYMENT_STATUSES.map((s) => ({ value: s, label: PAYMENT_LABEL[s] }))]} />
            <SelectField
              name="method"
              label="Method"
              defaultValue={q.method}
              options={[
                { value: "", label: "All methods" },
                { value: "card", label: "Card" },
                { value: "cod", label: "Pay on delivery" },
              ]}
            />
            <DateField name="from" label="Placed from" defaultValue={q.from} />
            <DateField name="to" label="Placed to" defaultValue={q.to} />
            <SelectField
              name="sort"
              label="Sort"
              defaultValue={q.sort}
              options={[
                { value: "", label: "Newest first" },
                { value: "oldest", label: "Oldest first" },
                { value: "total-desc", label: "Highest total" },
                { value: "total-asc", label: "Lowest total" },
              ]}
            />
            <ClearFilters href="/admin/orders" show={filtered} />
          </FilterForm>
        </div>
        {rows.length ? (
          <>
            <OrdersTable rows={rows} canEdit={can(admin.role, "orders:edit")} />
            <Pagination page={res.page} pageCount={res.pageCount} total={res.total} perPage={res.perPage} href={(p) => withParams("/admin/orders", params, { page: p })} />
          </>
        ) : (
          <Empty icon={<ShoppingBag className="h-5 w-5" aria-hidden="true" />} title={filtered ? "No orders match these filters" : "No orders yet"}>
            {filtered ? "Try a different search or clear the filters." : "Orders placed on the storefront appear here."}
          </Empty>
        )}
      </Card>
    </>
  );
}

export default function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Orders searchParams={searchParams} />
    </Suspense>
  );
}
