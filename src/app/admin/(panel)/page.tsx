import { AlertTriangle, PackageX, ShoppingBag } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { BarList, ColumnChart } from "@/components/admin/charts";
import { PeriodPicker } from "@/components/admin/period-picker";
import { Card, Delta, Empty, PageHeader, PageSkeleton, PaymentBadge, StatCard, StatusBadge, Table, td, th } from "@/components/admin/ui";
import { dateTime, dayLabel, money, monthLabel, num } from "@/lib/admin-format";
import { ORDER_STATUSES, STATUS_LABEL } from "@/lib/orders";
import { can, requireAdmin } from "@/lib/server/auth";
import { change } from "@/lib/server/data/analytics";
import { headline, periodFromParams, periodReport, recentOrders, trendReport } from "@/lib/server/data/dashboard";
import { variantRows } from "@/lib/server/data/inventory";
import { requestTime, storeTimezone } from "@/lib/server/store";

export const metadata: Metadata = { title: "Dashboard" };

async function Dashboard({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  const admin = await requireAdmin("dashboard:view", "/admin");
  const sp = await searchParams;
  const tz = storeTimezone();
  const now = await requestTime();
  const period = periodFromParams(sp, tz, now);
  const [h, r, trend, recent, rows] = await Promise.all([headline(tz, now), periodReport(period, tz), trendReport(tz, now), recentOrders(6), variantRows()]);
  const lowRows = rows.filter((x) => x.status === "active" && x.level !== "ok").sort((a, b) => a.stock - b.stock).slice(0, 6);
  const t = r.totals;
  const vs = `vs ${r.prev.label.toLowerCase()}`;
  const keep: Record<string, string> = {};

  return (
    <>
      <PageHeader
        title={`Good ${greeting(now, tz)}, ${admin.name.split(" ")[0]}`}
        description={
          <>
            All figures are net revenue (sales after discounts and refunds, plus shipping) from paid, non-cancelled orders, in the{" "}
            <span className="whitespace-nowrap">{tz.replace(/_/g, " ")}</span> time zone.
          </>
        }
      />
      {sp.denied && (
        <p role="alert" className="mb-6 rounded-md border border-[#f0c9c5] bg-[#fbeceb] px-4 py-3 text-sm text-danger">
          Your role doesn&apos;t include access to that page. Ask an administrator if you need it.
        </p>
      )}

      {/* Headline numbers */}
      <section aria-labelledby="h-sales">
        <h2 id="h-sales" className="sr-only">
          Sales at a glance
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
          <StatCard label="Total revenue" value={money(h.all.revenue)} hint={`All time · ${num(h.all.orders)} paid orders`} />
          <StatCard label="Today's sales" value={money(h.today.totals.revenue)} delta={<Delta value={h.today.change} label="vs yesterday" />} hint={`${num(h.today.totals.orders)} orders`} />
          <StatCard label="Yesterday's sales" value={money(h.yesterday.totals.revenue)} delta={<Delta value={h.yesterday.change} label="vs the day before" />} hint={`${num(h.yesterday.totals.orders)} orders`} />
          <StatCard label="This month" value={money(h.month.totals.revenue)} delta={<Delta value={h.month.change} label="vs same days last month" />} hint={`${num(h.month.totals.orders)} orders`} />
          <StatCard label="Last month" value={money(h.lastMonth.totals.revenue)} delta={<Delta value={h.lastMonth.change} label="vs the month before" />} hint={`${num(h.lastMonth.totals.orders)} orders`} />
        </div>
      </section>

      <section aria-labelledby="h-ops" className="mt-4">
        <h2 id="h-ops" className="sr-only">
          Orders, products and customers
        </h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-7">
          <StatCard label="Total orders" value={num(h.orders.total)} href="/admin/orders" />
          <StatCard label="Pending" value={num(h.orders.pending)} href="/admin/orders?status=pending" tone={h.orders.pending ? "warn" : undefined} />
          <StatCard label="Completed" value={num(h.orders.delivered)} href="/admin/orders?status=delivered" />
          <StatCard label="Cancelled" value={num(h.orders.cancelled)} href="/admin/orders?status=cancelled" />
          <StatCard label="Products" value={num(h.products.total)} hint={`${num(h.products.active)} active`} href="/admin/products" />
          <StatCard
            label="Low stock"
            value={num(h.products.lowProducts + h.products.outProducts)}
            hint={`${num(h.products.outProducts)} with sold-out variants`}
            href="/admin/inventory?level=attention"
            tone={h.products.lowProducts + h.products.outProducts ? "warn" : undefined}
          />
          <StatCard label="Customers" value={num(h.customers)} href="/admin/customers" />
        </div>
      </section>

      {/* Filtered report */}
      <section aria-labelledby="h-period" className="mt-10">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="h-period" className="heading-display text-[1.5rem]">
            {period.label}
          </h2>
          <p className="text-sm text-muted">
            {dayLabel(period.fromDay, true)} – {dayLabel(period.toDay, true)} · compared with {dayLabel(r.prev.fromDay, true)} – {dayLabel(r.prev.toDay, true)}
          </p>
        </div>
        <PeriodPicker base="/admin" preset={period.preset} from={period.fromDay} to={period.toDay} keep={keep} />

        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <StatCard label="Net revenue" value={money(t.revenue)} delta={<Delta value={change(t.revenue, r.prevTotals.revenue)} label={vs} />} />
          <StatCard label="Paid orders" value={num(t.orders)} delta={<Delta value={change(t.orders, r.prevTotals.orders)} label={vs} />} />
          <StatCard label="Average order value" value={money(t.aov)} delta={<Delta value={change(t.aov, r.prevTotals.aov)} label={vs} />} />
          <StatCard
            label="Awaiting payment"
            value={money(r.stats.awaitingAmount)}
            hint={`${num(r.stats.awaitingCount)} pay-on-delivery orders not yet collected (not counted as revenue)`}
          />
        </div>

        <div className="mt-4 grid gap-4 xl:grid-cols-3">
          <Card title="Daily sales" description="Net revenue per day" className="xl:col-span-2">
            <ColumnChart
              caption={`Daily net revenue, ${period.label}`}
              points={r.daily.map((d) => ({ key: d.key, label: dayLabel(d.key), fullLabel: dayLabel(d.key, true), value: d.revenue, compare: d.compare }))}
              format="money"
              axisFormat="moneyShort"
              seriesLabel={period.label}
              compareLabel={r.prev.label}
            />
          </Card>
          <Card title="Order statistics" description={`${num(r.stats.placed)} orders placed in this period, by current status`}>
            <BarList
              caption="Orders placed by status"
              format="number"
              rows={ORDER_STATUSES.map((s) => ({ key: s, label: STATUS_LABEL[s], value: r.stats.byStatus[s], href: `/admin/orders?status=${s}&from=${period.fromDay}&to=${period.toDay}` }))}
              empty="No orders were placed in this period."
            />
          </Card>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <Card title="Best-selling products" description="Units sold in paid orders">
            <BarList
              caption="Best-selling products by units"
              format="sold"
              rows={r.best.map((b) => ({ key: b.productId, label: b.name, value: b.units, detail: `${money(b.sales)} in item sales` }))}
              empty="No sales in this period yet."
            />
          </Card>
          <Card title="Revenue by category" description="Item sales before order discounts">
            <BarList
              caption="Item sales by category"
              format="money"
              rows={r.cats.map((c) => ({ key: c.category, label: c.name, value: c.sales, detail: `${num(c.units)} units` }))}
              empty="No sales in this period yet."
            />
          </Card>
        </div>
      </section>

      {/* Trends */}
      <section aria-labelledby="h-trends" className="mt-10">
        <h2 id="h-trends" className="heading-display mb-4 text-[1.5rem]">
          Trends
        </h2>
        <div className="grid gap-4 xl:grid-cols-3">
          <Card title={`Monthly sales, ${trend.year}`} description={`Net revenue per month, compared with ${trend.year - 1}`} className="xl:col-span-2">
            <ColumnChart
              caption={`Monthly net revenue ${trend.year}`}
              points={trend.monthly.map((m) => ({ key: m.key, label: monthLabel(m.key, false), fullLabel: monthLabel(m.key), value: m.revenue, compare: m.compare }))}
              format="money"
              axisFormat="moneyShort"
              seriesLabel={String(trend.year)}
              compareLabel={String(trend.year - 1)}
            />
          </Card>
          <Card title="Yearly revenue" description="Net revenue per calendar year">
            <ColumnChart
              caption="Net revenue per year"
              points={trend.years.map((y) => ({ key: y.key, label: y.key, fullLabel: y.key, value: y.revenue }))}
              format="money"
              axisFormat="moneyShort"
              seriesLabel="Net revenue"
            />
          </Card>
        </div>
      </section>

      {/* Work queues */}
      <section className="mt-10 grid gap-4 xl:grid-cols-3" aria-label="Needs attention">
        <Card
          title="Recent orders"
          className="xl:col-span-2"
          bodyClassName="p-0"
          actions={
            <Link href="/admin/orders" className="text-sm font-medium underline-offset-4 hover:underline">
              View all
            </Link>
          }
        >
          {recent.length ? (
            <Table>
              <thead>
                <tr>
                  <th className={th}>Order</th>
                  <th className={th}>Customer</th>
                  <th className={th}>Placed</th>
                  <th className={th}>Status</th>
                  <th className={th}>Payment</th>
                  <th className={`${th} text-right`}>Total</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((o) => (
                  <tr key={o.id} className="hover:bg-paper">
                    <td className={td}>
                      <Link href={`/admin/orders/${o.id}`} className="font-medium underline-offset-4 hover:underline">
                        {o.number}
                      </Link>
                    </td>
                    <td className={td}>{o.customerName}</td>
                    <td className={`${td} text-muted`}>{dateTime(o.createdAt, tz)}</td>
                    <td className={td}>
                      <StatusBadge status={o.status} />
                    </td>
                    <td className={td}>
                      <PaymentBadge status={o.payment.status} />
                    </td>
                    <td className={`${td} text-right tabular-nums`}>{money(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <Empty icon={<ShoppingBag className="h-5 w-5" aria-hidden="true" />} title="No orders yet">
              Orders placed on the storefront appear here straight away.
            </Empty>
          )}
        </Card>
        <Card
          title="Stock alerts"
          bodyClassName="p-0"
          actions={
            can(admin.role, "inventory:edit") ? (
              <Link href="/admin/inventory?level=attention" className="text-sm font-medium underline-offset-4 hover:underline">
                Manage
              </Link>
            ) : undefined
          }
        >
          {lowRows.length ? (
            <ul className="divide-y divide-line">
              {lowRows.map((x) => (
                <li key={`${x.productId}-${x.key}`} className="flex items-center gap-3 px-5 py-3 text-sm">
                  {x.level === "out" ? (
                    <PackageX className="h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 shrink-0 text-clay" aria-hidden="true" />
                  )}
                  <span className="min-w-0 flex-1">
                    <Link href={`/admin/products/${x.productId}`} className="block truncate font-medium underline-offset-4 hover:underline">
                      {x.name}
                    </Link>
                    <span className="block truncate text-xs text-muted">{x.label}</span>
                  </span>
                  <span className={x.level === "out" ? "font-medium text-danger" : "font-medium text-clay"}>{x.level === "out" ? "Sold out" : `${x.stock} left`}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="All stocked up">No active variant is at or below its low-stock level.</Empty>
          )}
        </Card>
      </section>
    </>
  );
}

function greeting(now: number, tz: string) {
  const h = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: tz }).format(now));
  return h < 12 ? "morning" : h < 18 ? "afternoon" : "evening";
}

export default function DashboardPage({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dashboard searchParams={searchParams} />
    </Suspense>
  );
}
