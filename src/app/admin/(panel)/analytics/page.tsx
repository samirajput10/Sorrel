import { Download, FileText } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";

import { BarList, ColumnChart } from "@/components/admin/charts";
import { PeriodPicker } from "@/components/admin/period-picker";
import { Card, Delta, PageHeader, PageSkeleton, StatCard } from "@/components/admin/ui";
import { cn } from "@/components/ui/cn";
import { dayLabel, money, monthLabel, num } from "@/lib/admin-format";
import { requireAdmin } from "@/lib/server/auth";
import { bestSellers, change, orderStats, salesByCategory, series, totalsFor, type Totals } from "@/lib/server/data/analytics";
import { periodFromParams } from "@/lib/server/data/dashboard";
import { requestTime, storeTimezone } from "@/lib/server/store";
import { addDays, addMonths, daysInMonth, dayKey, diffDays, isDay, makePeriod, previousPeriod, type Period } from "@/lib/tz";

export const metadata: Metadata = { title: "Sales & reports" };

type View = "day" | "month" | "range";
type SP = Record<string, string | string[] | undefined>;

const one = (sp: SP, k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : (sp[k] as string | undefined));

function resolve(sp: SP, tz: string, now: number): { view: View; period: Period; prev: Period } {
  const view: View = one(sp, "view") === "month" ? "month" : one(sp, "view") === "range" ? "range" : "day";
  const today = dayKey(now, tz);
  if (view === "day") {
    const d = one(sp, "day");
    const day = isDay(d) && d <= today ? d : today;
    const period = makePeriod(day, day, tz, "custom", dayLabel(day, true));
    const prevDay = addDays(day, -1);
    return { view, period, prev: makePeriod(prevDay, prevDay, tz, "custom", "the day before") };
  }
  if (view === "month") {
    const m = one(sp, "month");
    const month = m && /^\d{4}-(0[1-9]|1[0-2])$/.test(m) && m <= today.slice(0, 7) ? m : today.slice(0, 7);
    const last = `${month}-${String(daysInMonth(month)).padStart(2, "0")}`;
    const period = makePeriod(`${month}-01`, last, tz, "custom", monthLabel(month));
    const pm = addMonths(month, -1);
    return { view, period, prev: makePeriod(`${pm}-01`, `${pm}-${String(daysInMonth(pm)).padStart(2, "0")}`, tz, "custom", monthLabel(pm)) };
  }
  const period = periodFromParams(sp, tz, now);
  return { view, period, prev: previousPeriod(period, tz) };
}

const ROWS: { key: keyof Totals; label: string; sign?: "-" | "+"; strong?: boolean; help: string }[] = [
  { key: "gross", label: "Gross sales", help: "Item prices × quantities on paid orders, before discounts" },
  { key: "discounts", label: "Discounts", sign: "-", help: "Promo codes applied to those orders" },
  { key: "refunds", label: "Refunds", sign: "-", help: "Refunds issued in the period (cancelled orders excluded)" },
  { key: "net", label: "Net sales", strong: true, help: "Gross sales − discounts − refunds" },
  { key: "shipping", label: "Shipping charged", sign: "+", help: "Delivery fees paid by customers" },
  { key: "revenue", label: "Net revenue", strong: true, help: "Net sales + shipping" },
];

function Breakdown({ t, p, label, prevLabel }: { t: Totals; p: Totals; label: string; prevLabel: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] text-sm">
        <caption className="sr-only">Revenue breakdown for {label}, compared with {prevLabel}</caption>
        <thead>
          <tr className="text-left text-xs text-muted">
            <th className="border-b border-line pb-2 font-medium">Line</th>
            <th className="border-b border-line pb-2 text-right font-medium">{label}</th>
            <th className="border-b border-line pb-2 text-right font-medium">{prevLabel}</th>
            <th className="border-b border-line pb-2 text-right font-medium">Change</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((r) => {
            const c = change(t[r.key], p[r.key]);
            return (
              <tr key={r.key} className={r.strong ? "font-semibold" : undefined}>
                <th scope="row" className="border-b border-line py-2.5 text-left font-[inherit]">
                  {r.label}
                  <span className="block text-xs font-normal text-muted">{r.help}</span>
                </th>
                <td className="border-b border-line py-2.5 text-right tabular-nums">
                  {r.sign === "-" && t[r.key] ? "−" : ""}
                  {money(t[r.key])}
                </td>
                <td className="border-b border-line py-2.5 text-right tabular-nums text-muted">
                  {r.sign === "-" && p[r.key] ? "−" : ""}
                  {money(p[r.key])}
                </td>
                <td className="border-b border-line py-2.5 text-right text-xs tabular-nums text-muted">{c === null ? "—" : `${c > 0 ? "+" : ""}${c.toFixed(1)}%`}</td>
              </tr>
            );
          })}
          <tr>
            <th scope="row" className="py-2.5 text-left font-normal">
              Paid orders · units
            </th>
            <td className="py-2.5 text-right tabular-nums">
              {num(t.orders)} · {num(t.units)}
            </td>
            <td className="py-2.5 text-right tabular-nums text-muted">
              {num(p.orders)} · {num(p.units)}
            </td>
            <td />
          </tr>
        </tbody>
      </table>
    </div>
  );
}

async function Report({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin("analytics:view", "/admin/analytics");
  const sp = await searchParams;
  const tz = storeTimezone();
  const now = await requestTime();
  const { view, period, prev } = resolve(sp, tz, now);
  const today = dayKey(now, tz);
  const long = period.days > 92;
  const [t, p, trend, prevTrend, best, cats, stats] = await Promise.all([
    totalsFor(period),
    totalsFor(prev),
    series(period, tz, long ? "month" : "day"),
    series(prev, tz, long ? "month" : "day"),
    bestSellers(period, 10),
    salesByCategory(period),
    orderStats(period),
  ]);
  const vs = `vs ${prev.label}`;
  const exportQs = new URLSearchParams({ from: period.fromDay, to: period.toDay });

  const tab = (v: View, label: string) => (
    <Link
      href={`/admin/analytics?view=${v}`}
      aria-current={view === v ? "page" : undefined}
      className={cn("inline-flex h-9 items-center rounded-full px-4 text-sm", view === v ? "bg-ink text-paper" : "text-ink-2 hover:bg-paper-2")}
    >
      {label}
    </Link>
  );

  return (
    <>
      <PageHeader
        title="Sales & reports"
        description="Revenue counts paid, non-cancelled orders on the day payment was received. Pay-on-delivery orders count once delivered or marked paid."
        actions={
          <>
            <a href={`/api/admin/reports?format=csv&${exportQs}`} className="inline-flex h-9 items-center gap-2 rounded-full border border-line-strong bg-white px-4 text-sm font-medium hover:border-ink">
              <Download className="h-4 w-4" aria-hidden="true" /> CSV
            </a>
            <a href={`/api/admin/reports?format=pdf&${exportQs}`} className="inline-flex h-9 items-center gap-2 rounded-full border border-line-strong bg-white px-4 text-sm font-medium hover:border-ink">
              <FileText className="h-4 w-4" aria-hidden="true" /> PDF
            </a>
          </>
        }
      />

      <nav aria-label="Report type" className="mb-5 inline-flex gap-1 rounded-full border border-line bg-white p-1">
        {tab("day", "Daily")}
        {tab("month", "Monthly")}
        {tab("range", "Date range")}
      </nav>

      {view === "day" && (
        <Form action="/admin/analytics" className="mb-6 flex flex-wrap items-end gap-2">
          <input type="hidden" name="view" value="day" />
          <label className="flex flex-col gap-1 text-xs text-muted">
            Day
            <input type="date" name="day" defaultValue={period.fromDay} max={today} required className="h-10 rounded-md border border-line-strong bg-white px-3 text-sm text-ink" />
          </label>
          <button type="submit" className="h-10 rounded-full bg-ink px-5 text-sm font-medium text-paper">
            Show
          </button>
          <Link href={`/admin/analytics?view=day&day=${addDays(period.fromDay, -1)}`} className="inline-flex h-10 items-center rounded-full px-3 text-sm text-ink-2 hover:bg-paper-2">
            ← Previous day
          </Link>
          {period.fromDay < today && (
            <Link href={`/admin/analytics?view=day&day=${addDays(period.fromDay, 1)}`} className="inline-flex h-10 items-center rounded-full px-3 text-sm text-ink-2 hover:bg-paper-2">
              Next day →
            </Link>
          )}
        </Form>
      )}
      {view === "month" && (
        <Form action="/admin/analytics" className="mb-6 flex flex-wrap items-end gap-2">
          <input type="hidden" name="view" value="month" />
          <label className="flex flex-col gap-1 text-xs text-muted">
            Month
            <input type="month" name="month" defaultValue={period.fromDay.slice(0, 7)} max={today.slice(0, 7)} required className="h-10 rounded-md border border-line-strong bg-white px-3 text-sm text-ink" />
          </label>
          <button type="submit" className="h-10 rounded-full bg-ink px-5 text-sm font-medium text-paper">
            Show
          </button>
          <Link href={`/admin/analytics?view=month&month=${addMonths(period.fromDay.slice(0, 7), -1)}`} className="inline-flex h-10 items-center rounded-full px-3 text-sm text-ink-2 hover:bg-paper-2">
            ← Previous month
          </Link>
          {period.fromDay.slice(0, 7) < today.slice(0, 7) && (
            <Link href={`/admin/analytics?view=month&month=${addMonths(period.fromDay.slice(0, 7), 1)}`} className="inline-flex h-10 items-center rounded-full px-3 text-sm text-ink-2 hover:bg-paper-2">
              Next month →
            </Link>
          )}
        </Form>
      )}
      {view === "range" && <PeriodPicker base="/admin/analytics" preset={period.preset} from={period.fromDay} to={period.toDay} keep={{ view: "range" }} />}

      <h2 className="heading-display mb-1 text-[1.5rem]">{view === "range" ? period.label : period.label}</h2>
      <p className="mb-5 text-sm text-muted">
        {period.fromDay === period.toDay ? dayLabel(period.fromDay, true) : `${dayLabel(period.fromDay, true)} – ${dayLabel(period.toDay, true)}`} ({num(period.days)}{" "}
        {period.days === 1 ? "day" : "days"}) · compared with {prev.fromDay === prev.toDay ? dayLabel(prev.fromDay, true) : `${dayLabel(prev.fromDay, true)} – ${dayLabel(prev.toDay, true)}`}
      </p>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Net revenue" value={money(t.revenue)} delta={<Delta value={change(t.revenue, p.revenue)} label={vs} />} />
        <StatCard label="Gross sales" value={money(t.gross)} delta={<Delta value={change(t.gross, p.gross)} label={vs} />} />
        <StatCard label="Paid orders" value={num(t.orders)} delta={<Delta value={change(t.orders, p.orders)} label={vs} />} hint={`${num(stats.placed)} placed · ${num(stats.byStatus.cancelled)} cancelled`} />
        <StatCard label="Average order value" value={money(t.aov)} delta={<Delta value={change(t.aov, p.aov)} label={vs} />} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-5">
        <Card title="Revenue breakdown" className="xl:col-span-3">
          <Breakdown t={t} p={p} label={view === "day" ? "This day" : view === "month" ? "This month" : "This period"} prevLabel={prev.label.replace(/^the /, "").replace(/^./, (c) => c.toUpperCase())} />
          {stats.awaitingCount > 0 && (
            <p className="mt-4 rounded-md bg-paper-2 px-3 py-2 text-xs text-ink-2">
              Not included: {num(stats.awaitingCount)} pay-on-delivery {stats.awaitingCount === 1 ? "order" : "orders"} placed in this period worth {money(stats.awaitingAmount)} that{" "}
              {stats.awaitingCount === 1 ? "hasn't" : "haven't"} been paid yet.
            </p>
          )}
        </Card>
        <Card title={view === "day" ? "Best sellers this day" : "Best sellers"} description="Units in paid orders" className="xl:col-span-2">
          <BarList caption="Best sellers" format="sold" rows={best.map((b) => ({ key: b.productId, label: b.name, value: b.units, detail: `${money(b.sales)} in item sales` }))} empty="Nothing sold in this period." />
        </Card>
      </div>

      {view !== "day" && (
        <Card title="Trend" description={long ? "Net revenue per month" : "Net revenue per day"} className="mt-4">
          <ColumnChart
            caption={`Net revenue trend, ${period.label}`}
            points={trend.map((d, i) => ({
              key: d.key,
              label: long ? monthLabel(d.key, false) : dayLabel(d.key),
              fullLabel: long ? monthLabel(d.key) : dayLabel(d.key, true),
              value: d.revenue,
              compare: prevTrend[i]?.revenue,
            }))}
            format="money"
            axisFormat="moneyShort"
            seriesLabel={view === "month" ? period.label : "This period"}
            compareLabel={view === "month" ? prev.label : "Previous period"}
          />
        </Card>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Revenue by category" description="Item sales before order discounts">
          <BarList caption="Item sales by category" format="money" rows={cats.map((c) => ({ key: c.category, label: c.name, value: c.sales, detail: `${num(c.units)} units` }))} empty="Nothing sold in this period." />
        </Card>
        <Card title="Orders placed" description="By current status (all payment states)">
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
            {(["pending", "processing", "shipped", "delivered", "cancelled"] as const).map((s) => (
              <div key={s} className="rounded-md bg-paper p-3">
                <dt className="text-xs capitalize text-muted">{s}</dt>
                <dd className="mt-1 text-lg font-semibold tabular-nums">
                  <Link href={`/admin/orders?status=${s}&from=${period.fromDay}&to=${period.toDay}`} className="underline-offset-4 hover:underline">
                    {num(stats.byStatus[s])}
                  </Link>
                </dd>
              </div>
            ))}
            <div className="rounded-md bg-paper p-3">
              <dt className="text-xs text-muted">Days in report</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums">{num(diffDays(period.fromDay, period.toDay) + 1)}</dd>
            </div>
          </dl>
        </Card>
      </div>
    </>
  );
}

export default function AnalyticsPage({ searchParams }: PageProps<"/admin/analytics">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Report searchParams={searchParams} />
    </Suspense>
  );
}
