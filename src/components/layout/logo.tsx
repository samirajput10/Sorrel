import Link from "next/link";

import { cn } from "@/components/ui/cn";

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" aria-label="Sorrel — home" className={cn("inline-flex items-center gap-2 text-ink", className)}>
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
        <path d="M12 2.5c4.8 2.6 7.5 6.3 7.5 10.4A7.5 7.5 0 0 1 12 20.5a7.5 7.5 0 0 1-7.5-7.6C4.5 8.8 7.2 5.1 12 2.5Z" fill="currentColor" />
        <path d="M12 7v14" stroke="var(--color-paper)" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
      <span className="heading-display text-[1.6rem] leading-none tracking-[-0.03em]">sorrel</span>
    </Link>
  );
}
