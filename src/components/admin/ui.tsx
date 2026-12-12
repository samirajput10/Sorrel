import { ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight, Minus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/components/ui/cn";
import { pct } from "@/lib/admin-format";
import type { OrderStatus, PaymentStatus } from "@/lib/orders";
import { PAYMENT_LABEL, STATUS_LABEL } from "@/lib/orders";

export function PageHeader({ title, description, actions, back }: { title: string; description?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between lg:mb-8">
      <div className="min-w-0">
        {back && (
          <Link href={back.href} className="mb-2 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" /> {back.label}
          </Link>
        )}
        <h1 className="heading-display text-[1.9rem] leading-tight md:text-[2.2rem]">{title}</h1>
        {description && <div className="mt-1 text-sm text-muted">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, description, actions, children, className, bodyClassName }: { title?: ReactNode; description?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; bodyClassName?: string }) {
  return (
    <section className={cn("rounded-lg border border-line bg-white", className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            {title && <h2 className="text-[0.95rem] font-medium">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      <div className={cn("p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

/** Change vs a comparison period; `upIsGood` decides the colour. Icon + sign + text, never colour alone. */
export function Delta({ value, upIsGood = true, label }: { value: number | null; upIsGood?: boolean; label: string }) {
  const flat = value !== null && Math.abs(value) < 0.05;
  const up = value === null || value > 0;
  const good = flat ? null : up === upIsGood;
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight;
  return (
    <p className="mt-2 flex flex-wrap items-center gap-1 text-xs text-muted">
      <span
        className={cn(
          "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-medium",
          good === null ? "bg-stone text-ink-2" : good ? "bg-[#e3eee6] text-success" : "bg-[#fbeceb] text-danger",
        )}
      >
        <Icon className="h-3 w-3" aria-hidden="true" />
        {flat ? "0%" : pct(value)}
      </span>
      <span>{label}</span>
    </p>
  );
}

export function StatCard({ label, value, delta, hint, href, tone }: { label: string; value: ReactNode; delta?: ReactNode; hint?: ReactNode; href?: string; tone?: "warn" }) {
  const body = (
    <>
      <p className="text-sm text-muted">{label}</p>
      <p className={cn("mt-1.5 text-[1.3rem] font-semibold leading-tight tracking-tight tabular-nums sm:text-[1.6rem]", tone === "warn" && "text-clay")}>{value}</p>
      {delta}
      {hint && <p className="mt-2 text-xs text-muted">{hint}</p>}
    </>
  );
  const cls = "block min-w-0 rounded-lg border border-line bg-white p-4 sm:p-5";
  return href ? (
    <Link href={href} className={cn(cls, "transition-colors hover:border-line-strong")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

const STATUS_TONE: Record<OrderStatus, string> = {
  pending: "bg-clay-soft text-clay",
  processing: "bg-[#e6eef6] text-[#24557a]",
  shipped: "bg-[#ece8f6] text-[#4a3d7a]",
  delivered: "bg-[#e3eee6] text-success",
  cancelled: "bg-stone text-muted",
};

const PAYMENT_TONE: Record<PaymentStatus, string> = {
  paid: "bg-[#e3eee6] text-success",
  unpaid: "bg-clay-soft text-clay",
  partially_refunded: "bg-[#f6efdc] text-[#7a5a12]",
  refunded: "bg-stone text-ink-2",
  voided: "bg-stone text-muted",
};

export function Pill({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium", className)}>{children}</span>;
}

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <Pill className={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Pill>;
}

export function PaymentBadge({ status }: { status: PaymentStatus }) {
  return <Pill className={PAYMENT_TONE[status]}>{PAYMENT_LABEL[status]}</Pill>;
}

export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="w-full min-w-[640px] border-collapse text-left text-sm">{children}</table>
    </div>
  );
}

export const th = "border-b border-line px-4 py-3 text-xs font-medium uppercase tracking-wide text-muted first:pl-5 last:pr-5";
export const td = "border-b border-line px-4 py-3 align-middle first:pl-5 last:pr-5";

/** Pagination links that keep the current filters. */
export function Pagination({ page, pageCount, total, perPage, href }: { page: number; pageCount: number; total: number; perPage: number; href: (page: number) => string }) {
  if (total === 0) return null;
  const from = (page - 1) * perPage + 1;
  const to = Math.min(total, page * perPage);
  const btn = "inline-flex h-9 items-center gap-1 rounded-full border border-line-strong px-3 text-sm hover:border-ink";
  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm text-muted">
      <p>
        Showing <span className="font-medium text-ink">{from.toLocaleString()}</span>–<span className="font-medium text-ink">{to.toLocaleString()}</span> of{" "}
        <span className="font-medium text-ink">{total.toLocaleString()}</span>
      </p>
      <div className="flex items-center gap-2">
        {page > 1 ? (
          <Link href={href(page - 1)} className={btn} rel="prev">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Previous
          </Link>
        ) : (
          <span className={cn(btn, "pointer-events-none opacity-40")} aria-disabled="true">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Previous
          </span>
        )}
        <span className="tabular-nums">
          Page {page} of {pageCount}
        </span>
        {page < pageCount ? (
          <Link href={href(page + 1)} className={btn} rel="next">
            Next <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        ) : (
          <span className={cn(btn, "pointer-events-none opacity-40")} aria-disabled="true">
            Next <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
      </div>
    </nav>
  );
}

export function Empty({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      {icon && <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-stone text-ink-2">{icon}</div>}
      <p className="font-medium">{title}</p>
      {children && <div className="mt-1 max-w-sm text-sm text-muted">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function PageSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="skeleton mb-2 h-9 w-56" />
      <div className="skeleton mb-8 h-4 w-80 max-w-full" />
      <div className="skeleton mb-4 h-11 rounded-md" />
      <div className="rounded-lg border border-line bg-white p-5">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="skeleton mb-3 h-10" />
        ))}
      </div>
    </div>
  );
}

/** Build a URL from the current params with some overridden (undefined/"" removes). */
export function withParams(base: string, params: Record<string, string | undefined>, patch: Record<string, string | number | undefined>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...params, ...patch })) if (v !== undefined && v !== "") sp.set(k, String(v));
  const q = sp.toString();
  return q ? `${base}?${q}` : base;
}
