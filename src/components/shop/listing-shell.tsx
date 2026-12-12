"use client";

import { useRouter } from "next/navigation";
import { createContext, use, useTransition, type ReactNode } from "react";

import { cn } from "@/components/ui/cn";

interface Nav {
  navigate: (href: string) => void;
  pending: boolean;
}

const NavContext = createContext<Nav | null>(null);

export function useListingNav(): Nav {
  const ctx = use(NavContext);
  if (!ctx) throw new Error("useListingNav must be used inside ListingShell");
  return ctx;
}

/** Wraps a listing so filter/sort changes navigate in a transition and dim stale results. */
export function ListingShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const navigate = (href: string) => start(() => router.push(href, { scroll: false }));
  return <NavContext value={{ navigate, pending }}>{children}</NavContext>;
}

export function PendingArea({ children, className }: { children: ReactNode; className?: string }) {
  const { pending } = useListingNav();
  return (
    <div className={cn("transition-opacity duration-200", pending && "pointer-events-none opacity-50", className)} aria-busy={pending}>
      {children}
    </div>
  );
}
