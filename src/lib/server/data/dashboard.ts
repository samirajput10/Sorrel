import "server-only";

import { addDays, addMonths, daysInMonth, makePeriod, previousPeriod, resolvePeriod, type Period } from "@/lib/tz";

import { bestSellers, change, orderStats, salesByCategory, series, totalsFor, yearly } from "./analytics";
import { stockAlerts } from "./inventory";
import { countOrdersByStatus, recentOrders } from "./orders";
import { countProducts } from "./products";
import { countCustomers } from "./users";

export function periodFromParams(sp: Record<string, string | string[] | undefined>, tz: string, now: number, fallback = "30d"): Period {
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : (sp[k] as string | undefined));
  return resolvePeriod(one("range") ?? fallback, tz, now, { from: one("from"), to: one("to") });
}

/** Headline figures that don't depend on the selected range. */
export async function headline(tz: string, now: number) {
  const today = resolvePeriod("today", tz, now);
  const yesterday = resolvePeriod("yesterday", tz, now);
  const dayBefore = makePeriod(addDays(yesterday.fromDay, -1), addDays(yesterday.fromDay, -1), tz, "custom", "Day before");
  const month = resolvePeriod("month", tz, now);
  const monthPrev = previousPeriod(month, tz); // same days of last month
  const lastMonth = resolvePeriod("last-month", tz, now);
  const lm2 = addMonths(lastMonth.fromDay.slice(0, 7), -1);
  const monthBefore = makePeriod(`${lm2}-01`, `${lm2}-${String(daysInMonth(lm2)).padStart(2, "0")}`, tz, "custom", "Month before");
  const ALL = { from: "1970-01-01T00:00:00.000Z", to: "9999-12-31T00:00:00.000Z" };

  const [all, t, y, db, m, mp, lm, mb, statusCounts, products, activeProducts, alerts, customers] = await Promise.all([
    totalsFor(ALL),
    totalsFor(today),
    totalsFor(yesterday),
    totalsFor(dayBefore),
    totalsFor(month),
    totalsFor(monthPrev),
    totalsFor(lastMonth),
    totalsFor(monthBefore),
    countOrdersByStatus(),
    countProducts(),
    countProducts({ status: "active" }),
    stockAlerts(),
    countCustomers(),
  ]);
  const totalOrders = Object.values(statusCounts).reduce((a, b) => a + b, 0);
  return {
    all,
    today: { totals: t, change: change(t.revenue, y.revenue) },
    yesterday: { totals: y, change: change(y.revenue, db.revenue) },
    month: { totals: m, change: change(m.revenue, mp.revenue), period: month },
    lastMonth: { totals: lm, change: change(lm.revenue, mb.revenue), period: lastMonth },
    orders: { total: totalOrders, ...statusCounts },
    products: { total: products, active: activeProducts, ...alerts },
    customers,
  };
}

/** Everything that follows the date filter. */
export async function periodReport(p: Period, tz: string) {
  const prev = previousPeriod(p, tz);
  const [totals, prevTotals, days, prevDays, stats, best, cats] = await Promise.all([
    totalsFor(p),
    totalsFor(prev),
    series(p, tz, "day"),
    series(prev, tz, "day"),
    orderStats(p),
    bestSellers(p, 8),
    salesByCategory(p),
  ]);
  return {
    prev,
    totals,
    prevTotals,
    // Align the comparison day-by-day (day 1 with day 1, ...).
    daily: days.map((d, i) => ({ ...d, compare: prevDays[i]?.revenue })),
    stats,
    best,
    cats,
  };
}

export async function trendReport(tz: string, now: number) {
  const year = resolvePeriod("year", tz, now);
  const y = Number(year.fromDay.slice(0, 4));
  const fullYear = makePeriod(`${y}-01-01`, `${y}-12-31`, tz, "custom", String(y));
  const lastYear = makePeriod(`${y - 1}-01-01`, `${y - 1}-12-31`, tz, "custom", String(y - 1));
  const [months, prevMonths, years] = await Promise.all([series(fullYear, tz, "month"), series(lastYear, tz, "month"), yearly(tz, now)]);
  return { year: y, monthly: months.map((m, i) => ({ ...m, compare: prevMonths[i]?.revenue })), years };
}

export { recentOrders };
