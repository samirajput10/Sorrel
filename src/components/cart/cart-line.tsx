"use client";

import Image from "next/image";
import Link from "next/link";

import { cn } from "@/components/ui/cn";
import { cart, lineKey, type CartLine } from "@/lib/client/cart";
import { toast } from "@/lib/client/toast";
import { formatPrice } from "@/lib/format";
import { MAX_QTY_PER_LINE } from "@/lib/pricing";

import { QuantityStepper } from "./quantity-stepper";

export function CartLineItem({ line, size = "md", onNavigate, error }: { line: CartLine; size?: "sm" | "md"; onNavigate?: () => void; error?: string }) {
  const key = lineKey(line);
  const max = Math.min(MAX_QTY_PER_LINE, line.maxQuantity);
  const remove = () => {
    const removed = cart.remove(key);
    if (removed) toast(`Removed ${removed.name}`, { action: { label: "Undo", onClick: () => cart.restore(removed) } });
  };
  return (
    <li className="flex gap-4 py-5">
      <Link
        href={`/products/${line.slug}`}
        onClick={onNavigate}
        className={cn("relative shrink-0 overflow-hidden rounded-sm bg-photo", size === "sm" ? "h-[110px] w-[88px]" : "h-[140px] w-[112px]")}
        tabIndex={-1}
        aria-hidden="true"
      >
        <Image src={line.image} alt="" fill sizes="112px" quality={70} className="object-cover" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-medium leading-snug">
              <Link href={`/products/${line.slug}`} onClick={onNavigate} className="hover:underline underline-offset-4">
                {line.name}
              </Link>
            </h3>
            <p className="mt-0.5 text-xs text-muted">
              {[line.colorName, line.sizeName].filter(Boolean).join(" · ")}
            </p>
            {line.quantity > 1 && <p className="mt-0.5 text-xs text-muted">{formatPrice(line.price)} each</p>}
          </div>
          <p className="text-sm font-medium tabular-nums">{formatPrice(line.price * line.quantity)}</p>
        </div>
        <div className="mt-auto flex items-center justify-between pt-3">
          <QuantityStepper
            value={line.quantity}
            max={max}
            onChange={(q) => cart.setQuantity(key, q)}
            label={`Quantity for ${line.name}`}
            size="sm"
          />
          <button type="button" onClick={remove} className="text-xs text-muted underline underline-offset-4 hover:text-ink">
            Remove<span className="sr-only"> {line.name}</span>
          </button>
        </div>
        {line.quantity >= max && max < MAX_QTY_PER_LINE && <p className="mt-2 text-xs text-clay">Only {max} available</p>}
        {error && (
          <p className="mt-2 text-xs font-medium text-danger" role="alert">
            {error}
          </p>
        )}
      </div>
    </li>
  );
}
