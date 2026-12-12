import "server-only";

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { io } from "next/cache";
import { cookies } from "next/headers";

/**
 * Stateless signed session cookie: base64url(JSON payload).HMAC-SHA256.
 * HttpOnly + SameSite=Lax + Secure (in production) keep it out of reach of
 * scripts and cross-site requests. Server Actions add Origin checks on top.
 */
const COOKIE = "sorrel_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export interface SessionPayload {
  uid: string;
  /** Must equal the user's sessionVersion, so bumping it signs out every device. */
  v: number;
  /** Issued-at (seconds): the admin area requires a recent sign-in. */
  iat: number;
  exp: number;
}
type Payload = SessionPayload;

let devSecret: string | undefined;

function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build") {
    throw new Error("AUTH_SECRET must be set to a random string of at least 32 characters.");
  }
  devSecret ??= randomBytes(32).toString("hex");
  return devSecret;
}

function sign(data: string): string {
  return createHmac("sha256", secret()).update(data).digest("base64url");
}

export function encodeSession(uid: string, version = 0, now = Date.now()): string {
  const iat = Math.floor(now / 1000);
  const body = Buffer.from(JSON.stringify({ uid, v: version, iat, exp: iat + MAX_AGE } satisfies Payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function decodeSession(token: string | undefined, now = Date.now()): Payload | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = Buffer.from(sign(body));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Payload;
    if (typeof p.uid !== "string" || typeof p.exp !== "number" || p.exp * 1000 < now) return null;
    return { uid: p.uid, v: typeof p.v === "number" ? p.v : 0, iat: typeof p.iat === "number" ? p.iat : 0, exp: p.exp };
  } catch {
    return null;
  }
}

/** The verified session payload. Callers must still check `v` against the user record. */
export async function getSession(): Promise<SessionPayload | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  // Expiry is checked against the clock, which must be read at request time.
  await io();
  return decodeSession(token);
}

export async function startSession(uid: string, version = 0): Promise<void> {
  const jar = await cookies();
  jar.set(COOKIE, encodeSession(uid, version), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && !process.env.NEXT_PUBLIC_SITE_URL?.startsWith("http://"),
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}
