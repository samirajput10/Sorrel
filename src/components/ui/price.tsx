import { formatPrice } from "@/lib/format";

import { cn } from "./cn";

export function Price({
  price,
  compareAt,
  className,
  size = "md",
}: {
  price: number;
  compareAt?: number;
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  const onSale = !!compareAt && compareAt > price;
  const text = size === "lg" ? "text-xl" : size === "sm" ? "text-sm" : "text-[0.95rem]";
  return (
    <p className={cn("relative flex items-baseline gap-2 tabular-nums", text, className)}>
      {onSale ? (
        <>
          <span className="sr-only">Sale price</span>
          <span className="font-medium text-clay">{formatPrice(price)}</span>
          <span className="sr-only">, regular price</span>
          <s className="text-muted decoration-1">{formatPrice(compareAt)}</s>
        </>
      ) : (
        <span className="font-medium">{formatPrice(price)}</span>
      )}
    </p>
  );
}
