/** Formatting helpers for the admin (client-safe). */
const money2 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money0 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/** Cents to a currency string, always with cents (accounting views). */
export function money(cents: number): string {
  return money2.format(cents / 100);
}

/** Cents to a rounded currency string for axes and tiles. */
export function moneyShort(cents: number): string {
  const d = cents / 100;
  return Math.abs(d) >= 10_000 ? `$${compact.format(d)}` : money0.format(d);
}

export function num(n: number): string {
  return n.toLocaleString("en-US");
}

export function dateTime(iso: string, tz: string): string {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: tz }).format(new Date(iso));
}

export function date(iso: string, tz: string): string {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: tz }).format(new Date(iso));
}

/** "2026-12-09" → "Dec 9" (calendar day, no zone shift). */
export function dayLabel(day: string, withYear = false): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC" }).format(
    Date.UTC(y, m - 1, d),
  );
}

/** "2026-12" → "Dec 2026" or "Dec". */
export function monthLabel(month: string, withYear = true): string {
  const [y, m] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { month: "short", ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC" }).format(Date.UTC(y, m - 1, 1));
}

export function pct(n: number | null): string {
  if (n === null) return "New";
  const r = Math.round(n * 10) / 10;
  return `${r > 0 ? "+" : ""}${r}%`;
}
