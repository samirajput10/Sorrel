"use server";

import { col, DuplicateError, type SubscriberRecord } from "@/lib/server/db";
import { clean, validateEmail } from "@/lib/validation";

export interface NewsletterState {
  status: "idle" | "success" | "error";
  message?: string;
  code?: string;
}

export async function subscribe(_: NewsletterState, form: FormData): Promise<NewsletterState> {
  const email = clean(form.get("email"), 254).toLowerCase();
  // Honeypot: real people never fill this hidden field.
  if (clean(form.get("company"))) return { status: "success", message: "Thanks for subscribing!", code: "WELCOME10" };
  const err = validateEmail(email);
  if (err) return { status: "error", message: err };
  let created = true;
  try {
    await col<SubscriberRecord>("subscribers").insertOne({ email, createdAt: new Date().toISOString() });
  } catch (e) {
    if (!(e instanceof DuplicateError)) throw e;
    created = false;
  }
  return {
    status: "success",
    message: created ? "You're on the list. Here's 10% off your first order:" : "You're already subscribed — here's your code again:",
    code: "WELCOME10",
  };
}
