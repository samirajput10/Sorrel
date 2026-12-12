import "server-only";

import { io } from "next/cache";

import { DEFAULT_TIMEZONE, isValidTimeZone } from "@/lib/tz";

/** The store's reporting time zone (STORE_TIMEZONE), used for every day/month boundary. */
export function storeTimezone(): string {
  const tz = process.env.STORE_TIMEZONE;
  return tz && isValidTimeZone(tz) ? tz : DEFAULT_TIMEZONE;
}

/** The current time for request-time reports (marks the render as dynamic first). */
export async function requestTime(): Promise<number> {
  await io();
  return Date.now();
}
