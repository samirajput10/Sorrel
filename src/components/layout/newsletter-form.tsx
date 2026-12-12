"use client";

import { ArrowRight, Check, Copy } from "lucide-react";
import { useActionState, useState } from "react";

import { subscribe, type NewsletterState } from "@/actions/newsletter";
import { cn } from "@/components/ui/cn";
import { toast } from "@/lib/client/toast";

export function NewsletterForm({ idPrefix, compact, dark }: { idPrefix: string; compact?: boolean; dark?: boolean }) {
  const [state, action, pending] = useActionState<NewsletterState, FormData>(subscribe, { status: "idle" });
  const [copied, setCopied] = useState(false);
  const id = `${idPrefix}-email`;

  if (state.status === "success") {
    return (
      <div className={cn("mt-4 rounded-md border p-4 text-sm", dark ? "border-paper/25" : "border-line-strong bg-paper")} role="status">
        <p className="flex items-center gap-2 font-medium">
          <Check className="h-4 w-4" aria-hidden="true" /> {state.message}
        </p>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(state.code ?? "");
              setCopied(true);
              toast("Code copied — apply it at checkout", { tone: "success" });
            } catch {
              /* clipboard unavailable: code is visible anyway */
            }
          }}
          className={cn(
            "mt-3 inline-flex items-center gap-2 rounded-full border border-dashed px-4 py-2 font-mono text-sm tracking-wider",
            dark ? "border-paper/50" : "border-ink/40",
          )}
          aria-label={`Copy discount code ${state.code}`}
        >
          {state.code}
          {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
        </button>
      </div>
    );
  }

  return (
    <form action={action} className="mt-4" noValidate>
      <label htmlFor={id} className="sr-only">
        Email address
      </label>
      <div className={cn("flex gap-2", compact ? "flex-row" : "flex-col sm:flex-row")}>
        <input
          id={id}
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="Email address"
          aria-invalid={state.status === "error" || undefined}
          aria-describedby={state.status === "error" ? `${id}-error` : undefined}
          className={cn(
            "h-12 min-w-0 flex-1 rounded-full border px-5 text-sm focus:outline-none focus:ring-2",
            dark
              ? "border-paper/30 bg-transparent text-paper placeholder:text-paper/60 focus:border-paper focus:ring-paper/20"
              : "border-line-strong bg-white text-ink placeholder:text-muted focus:border-ink focus:ring-ink/10",
          )}
        />
        {/* Honeypot field, hidden from people and assistive tech. */}
        <input type="text" name="company" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
        <button
          type="submit"
          disabled={pending}
          className={cn(
            "inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full px-6 text-sm font-medium transition-colors disabled:opacity-60",
            dark ? "bg-paper text-ink hover:bg-white" : "bg-ink text-paper hover:bg-ink-2",
          )}
          aria-label={compact ? "Subscribe" : undefined}
        >
          {compact ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : pending ? "Subscribing…" : "Subscribe"}
        </button>
      </div>
      {state.status === "error" && (
        <p id={`${id}-error`} className={cn("mt-2 text-xs font-medium", dark ? "text-[#ffb4a8]" : "text-danger")} role="alert">
          {state.message}
        </p>
      )}
    </form>
  );
}
