"use client";

import { Tag, X } from "lucide-react";
import { useState, useTransition } from "react";

import { checkPromo } from "@/actions/checkout";
import { cart, useCart } from "@/lib/client/cart";
import { toast } from "@/lib/client/toast";
import { PROMO_CODES } from "@/lib/pricing";

export function PromoCode() {
  const promo = useCart((s) => s.promo);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (promo) {
    return (
      <div className="flex items-center justify-between rounded-sm bg-paper-2 px-3 py-2.5 text-sm">
        <span className="flex items-center gap-2">
          <Tag className="h-4 w-4 text-moss" aria-hidden="true" />
          <span>
            <strong className="font-medium">{promo}</strong> · {PROMO_CODES[promo]?.label}
          </span>
        </span>
        <button type="button" onClick={() => cart.setPromo(null)} aria-label={`Remove code ${promo}`} className="rounded-full p-1 hover:bg-stone">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  const apply = () => {
    if (!code.trim()) {
      setError("Enter a discount code.");
      return;
    }
    start(async () => {
      const res = await checkPromo(code);
      if (res.ok && res.code) {
        cart.setPromo(res.code);
        setCode("");
        setError(null);
        toast(`Code ${res.code} applied`, { tone: "success" });
      } else {
        setError("That code isn't valid. Check the spelling and try again.");
      }
    });
  };

  // Not a <form>: this control is also rendered inside the checkout form.
  return (
    <div>
      <label htmlFor="promo" className="text-sm font-medium">
        Discount code
      </label>
      <div className="mt-1.5 flex gap-2">
        <input
          id="promo"
          value={code}
          onChange={(e) => {
            setCode(e.target.value.toUpperCase());
            setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              apply();
            }
          }}
          autoComplete="off"
          placeholder="e.g. WELCOME10"
          aria-invalid={!!error || undefined}
          aria-describedby={error ? "promo-error" : undefined}
          className="h-11 min-w-0 flex-1 rounded-sm border border-line-strong bg-white px-3 text-sm uppercase tracking-wide placeholder:normal-case placeholder:tracking-normal focus:border-ink focus:outline-none"
        />
        <button
          type="button"
          onClick={apply}
          disabled={pending}
          className="h-11 shrink-0 rounded-sm border border-ink px-4 text-sm font-medium hover:bg-ink hover:text-paper disabled:opacity-60"
        >
          {pending ? "Checking…" : "Apply"}
        </button>
      </div>
      {error && (
        <p id="promo-error" className="mt-1.5 text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
