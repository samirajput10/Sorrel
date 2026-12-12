import { cn } from "./cn";

const STAR = "M10 1.6l2.47 5.3 5.8.66-4.3 3.95 1.17 5.72L10 14.35l-5.14 2.88 1.17-5.72-4.3-3.95 5.8-.66z";

/** Accessible star rating; partial stars use a clipped overlay. */
export function Stars({ value, size = 14, className }: { value: number; size?: number; className?: string }) {
  return (
    <span className={cn("relative inline-flex", className)} aria-hidden="true">
      <span className="flex gap-px text-line-strong">
        {Array.from({ length: 5 }, (_, i) => (
          <svg key={i} width={size} height={size} viewBox="0 0 20 20" fill="currentColor">
            <path d={STAR} />
          </svg>
        ))}
      </span>
      <span className="absolute inset-0 flex gap-px overflow-hidden text-star" style={{ width: `${(value / 5) * 100}%` }}>
        {Array.from({ length: 5 }, (_, i) => (
          <svg key={i} width={size} height={size} viewBox="0 0 20 20" fill="currentColor" className="shrink-0">
            <path d={STAR} />
          </svg>
        ))}
      </span>
    </span>
  );
}

export function Rating({ value, count, className, size }: { value: number; count?: number; className?: string; size?: number }) {
  if (count === 0) return <span className={cn("text-xs text-muted", className)}>No reviews yet</span>;
  return (
    <span className={cn("relative inline-flex items-center gap-1.5 text-xs text-muted", className)}>
      <Stars value={value} size={size} />
      <span className="sr-only">Rated {value.toFixed(1)} out of 5</span>
      {count != null && (
        <span>
          <span aria-hidden="true">{value.toFixed(1)} </span>({count.toLocaleString("en-US")}
          <span className="sr-only"> reviews</span>)
        </span>
      )}
    </span>
  );
}
