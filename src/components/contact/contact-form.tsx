"use client";

import { CheckCircle2 } from "lucide-react";
import { useActionState } from "react";

import { sendMessage, type ContactState } from "@/actions/contact";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, controlClass } from "@/components/ui/field";

const TOPICS = [
  { value: "order", label: "An order I've placed" },
  { value: "product", label: "A product question" },
  { value: "returns", label: "Returns & exchanges" },
  { value: "trade", label: "Trade & wholesale" },
  { value: "other", label: "Something else" },
];

export function ContactForm({ defaultEmail, defaultName }: { defaultEmail?: string; defaultName?: string }) {
  const [state, action, pending] = useActionState<ContactState, FormData>(sendMessage, { status: "idle" });

  if (state.status === "success") {
    return (
      <div role="status" className="rounded-lg bg-paper-2 p-8 text-center">
        <CheckCircle2 className="mx-auto mb-4 h-10 w-10 text-success" strokeWidth={1.5} aria-hidden="true" />
        <h2 className="heading-display text-2xl">Thanks — message received</h2>
        <p className="mt-2 text-muted">We reply to every message within one working day.</p>
      </div>
    );
  }

  const v = state.values;
  return (
    <form action={action} className="space-y-5" noValidate>
      <div className="grid gap-5 sm:grid-cols-2">
        <Input label="Name" name="name" id="name" autoComplete="name" required maxLength={80} defaultValue={v?.name ?? defaultName} error={state.errors?.name} />
        <Input
          label="Email"
          name="email"
          id="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={v?.email ?? defaultEmail}
          error={state.errors?.email}
        />
      </div>
      <Select label="Topic" name="topic" id="topic" defaultValue={v?.topic ?? "order"}>
        {TOPICS.map((t) => (
          <option key={t.value} value={t.value}>
            {t.label}
          </option>
        ))}
      </Select>
      <Field id="message" label="Message" error={state.errors?.message} hint="Include your order number if you have one.">
        <textarea
          id="message"
          name="message"
          rows={6}
          required
          minLength={10}
          maxLength={2000}
          defaultValue={v?.message}
          aria-invalid={state.errors?.message ? true : undefined}
          aria-describedby={state.errors?.message ? "message-error" : "message-hint"}
          className={controlClass(!!state.errors?.message, "resize-y py-3")}
        />
      </Field>
      <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">
        {pending ? "Sending…" : "Send message"}
      </Button>
    </form>
  );
}
