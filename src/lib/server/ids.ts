import "server-only";

import { randomBytes, randomInt } from "node:crypto";

const ALPHABET = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Unguessable identifier (~128 bits) for URLs such as order confirmations. */
export function secureId(length = 22): string {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

/** Human-friendly order number, e.g. SR-48291-K7. */
export function orderNumber(): string {
  return `SR-${randomInt(10000, 99999)}-${ALPHABET[randomInt(ALPHABET.length)].toUpperCase()}${randomInt(2, 10)}`;
}
