"use server";

import { col, type MessageRecord } from "@/lib/server/db";
import { secureId } from "@/lib/server/ids";
import { clean, validateEmail, validateName, type FieldErrors } from "@/lib/validation";

export interface ContactState {
  status: "idle" | "success" | "error";
  errors?: FieldErrors<"name" | "email" | "message">;
  values?: { name: string; email: string; topic: string; message: string };
}

const TOPICS = new Set(["order", "product", "returns", "trade", "other"]);

export async function sendMessage(_: ContactState, form: FormData): Promise<ContactState> {
  const values = {
    name: clean(form.get("name"), 80),
    email: clean(form.get("email"), 254).toLowerCase(),
    topic: TOPICS.has(clean(form.get("topic"))) ? clean(form.get("topic")) : "other",
    message: clean(form.get("message"), 2000),
  };
  const errors: ContactState["errors"] = {};
  const n = validateName(values.name);
  const e = validateEmail(values.email);
  if (n) errors.name = n;
  if (e) errors.email = e;
  if (values.message.length < 10) errors.message = "Tell us a little more (at least 10 characters).";
  if (Object.keys(errors).length) return { status: "error", errors, values };
  await col<MessageRecord>("messages").insertOne({ id: secureId(12), ...values, createdAt: new Date().toISOString() });
  return { status: "success" };
}
