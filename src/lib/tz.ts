/**
 * Calendar maths in the store's time zone (STORE_TIMEZONE, IANA name).
 * All reporting periods are calendar days/months in that zone, converted to
 * UTC instants for querying. DST transitions are handled by re-checking the
 * offset at the computed instant. No dependencies: Intl only.
 */

export const DEFAULT_TIMEZONE = "America/New_York";

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function partsFormatter(tz: string) {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    fmtCache.set(tz, f);
  }
  return f;
}

export interface ZonedParts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export function zonedParts(instant: Date | number, tz: string): ZonedParts {
  const parts = partsFormatter(tz).formatToParts(new Date(instant));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour") % 24, minute: get("minute"), second: get("second") };
}

/** Milliseconds the zone is ahead of UTC at the given instant. */
function offsetAt(instant: number, tz: string): number {
  const p = zonedParts(instant, tz);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(instant / 1000) * 1000;
}

/** The UTC instant of local midnight at the start of the given calendar date. */
export function startOfDay(day: string, tz: string): number {
  const [y, m, d] = day.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d);
  let t = guess - offsetAt(guess, tz);
  t = guess - offsetAt(t, tz);
  return t;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Calendar date ("YYYY-MM-DD") of an instant in the zone. */
export function dayKey(instant: Date | number | string, tz: string): string {
  const p = zonedParts(typeof instant === "string" ? Date.parse(instant) : instant, tz);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

export function monthKey(instant: Date | number | string, tz: string): string {
  return dayKey(instant, tz).slice(0, 7);
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}`;
}

export function daysInMonth(month: string): number {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function diffDays(a: string, b: string): number {
  return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86_400_000);
}

export function isDay(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z"));
}

// ------------------------------------------------------------------- periods

export type Preset = "today" | "yesterday" | "7d" | "30d" | "month" | "last-month" | "year" | "custom";

export const PRESETS: { value: Exclude<Preset, "custom">; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "month", label: "This month" },
  { value: "last-month", label: "Last month" },
  { value: "year", label: "This year" },
];

export interface Period {
  preset: Preset;
  label: string;
  /** Inclusive first and last calendar days in the store zone. */
  fromDay: string;
  toDay: string;
  /** UTC instants: [from, to). */
  from: string;
  to: string;
  days: number;
}

export function makePeriod(fromDay: string, toDay: string, tz: string, preset: Preset, label: string): Period {
  if (fromDay > toDay) [fromDay, toDay] = [toDay, fromDay];
  return {
    preset,
    label,
    fromDay,
    toDay,
    from: new Date(startOfDay(fromDay, tz)).toISOString(),
    to: new Date(startOfDay(addDays(toDay, 1), tz)).toISOString(),
    days: diffDays(fromDay, toDay) + 1,
  };
}

const MAX_CUSTOM_DAYS = 3660;

/** Resolve a preset (or custom range) to a period, relative to `now`. */
export function resolvePeriod(
  preset: string | undefined,
  tz: string,
  now: number,
  custom?: { from?: string; to?: string },
): Period {
  const today = dayKey(now, tz);
  const month = today.slice(0, 7);
  switch (preset) {
    case "yesterday": {
      const y = addDays(today, -1);
      return makePeriod(y, y, tz, "yesterday", "Yesterday");
    }
    case "7d":
      return makePeriod(addDays(today, -6), today, tz, "7d", "Last 7 days");
    case "30d":
      return makePeriod(addDays(today, -29), today, tz, "30d", "Last 30 days");
    case "month":
      return makePeriod(`${month}-01`, today, tz, "month", "This month");
    case "last-month": {
      const lm = addMonths(month, -1);
      return makePeriod(`${lm}-01`, `${lm}-${pad(daysInMonth(lm))}`, tz, "last-month", "Last month");
    }
    case "year":
      return makePeriod(`${today.slice(0, 4)}-01-01`, today, tz, "year", "This year");
    case "custom": {
      if (isDay(custom?.from) && isDay(custom?.to)) {
        const [from, b] = custom.from <= custom.to ? [custom.from, custom.to] : [custom.to, custom.from];
        let a = from;
        if (diffDays(a, b) > MAX_CUSTOM_DAYS) a = addDays(b, -MAX_CUSTOM_DAYS);
        return makePeriod(a, b, tz, "custom", rangeLabel(a, b));
      }
      return makePeriod(addDays(today, -29), today, tz, "30d", "Last 30 days");
    }
    case "today":
      return makePeriod(today, today, tz, "today", "Today");
    default:
      return makePeriod(addDays(today, -29), today, tz, "30d", "Last 30 days");
  }
}

/**
 * The period to compare against: the same span of the previous month/year
 * for month-to-date and year-to-date, otherwise the equal-length window
 * immediately before.
 */
export function previousPeriod(p: Period, tz: string): Period {
  if (p.preset === "month" || p.preset === "last-month") {
    const prev = addMonths(p.fromDay.slice(0, 7), -1);
    const lastDay = Math.min(Number(p.toDay.slice(8)), daysInMonth(prev));
    const end = p.preset === "last-month" ? daysInMonth(prev) : lastDay;
    return makePeriod(`${prev}-01`, `${prev}-${pad(end)}`, tz, "custom", "Previous month");
  }
  if (p.preset === "year") {
    const y = Number(p.fromDay.slice(0, 4)) - 1;
    const md = p.toDay.slice(5) === "02-29" ? "02-28" : p.toDay.slice(5);
    return makePeriod(`${y}-01-01`, `${y}-${md}`, tz, "custom", "Same period last year");
  }
  const end = addDays(p.fromDay, -1);
  return makePeriod(addDays(end, -(p.days - 1)), end, tz, "custom", "Previous period");
}

export function eachDay(fromDay: string, toDay: string): string[] {
  const out: string[] = [];
  for (let d = fromDay; d <= toDay; d = addDays(d, 1)) out.push(d);
  return out;
}

export function eachMonth(fromMonth: string, toMonth: string): string[] {
  const out: string[] = [];
  for (let m = fromMonth; m <= toMonth; m = addMonths(m, 1)) out.push(m);
  return out;
}

/** "Nov 1 – 30, 2026", "Nov 28 – Dec 3, 2026", "Dec 30, 2025 – Jan 2, 2026" for day keys. */
export function rangeLabel(from: string, to: string): string {
  const d = (k: string) => new Date(`${k}T12:00:00Z`);
  const fmt = (k: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...o }).format(d(k));
  if (from === to) return fmt(from, { month: "short", day: "numeric", year: "numeric" });
  if (from.slice(0, 4) !== to.slice(0, 4)) return `${fmt(from, { month: "short", day: "numeric", year: "numeric" })} – ${fmt(to, { month: "short", day: "numeric", year: "numeric" })}`;
  if (from.slice(0, 7) === to.slice(0, 7)) return `${fmt(from, { month: "short", day: "numeric" })} – ${fmt(to, { day: "numeric", year: "numeric" })}`;
  return `${fmt(from, { month: "short", day: "numeric" })} – ${fmt(to, { month: "short", day: "numeric", year: "numeric" })}`;
}
