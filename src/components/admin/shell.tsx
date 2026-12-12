"use client";

import {
  BarChart3,
  Boxes,
  ExternalLink,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShieldCheck,
  ShoppingBag,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

import { adminLogout } from "@/actions/admin/auth";
import { Logo } from "@/components/layout/logo";
import { cn } from "@/components/ui/cn";
import { Sheet } from "@/components/ui/sheet";
import { Toaster } from "@/components/ui/toaster";

import { ConfirmHost } from "./confirm";

const ICONS = {
  dashboard: LayoutDashboard,
  orders: ShoppingBag,
  products: Package,
  categories: FolderTree,
  inventory: Boxes,
  customers: Users,
  analytics: BarChart3,
  team: ShieldCheck,
};

export interface NavItem {
  href: string;
  label: string;
  icon: keyof typeof ICONS;
  badge?: number;
}

function isActive(pathname: string, href: string) {
  return href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);
}

function Nav({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <ul className="space-y-0.5">
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active = isActive(pathname, item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-10 items-center gap-3 rounded-md px-3 text-sm transition-colors",
                active ? "bg-ink text-paper" : "text-ink-2 hover:bg-stone/70 hover:text-ink",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="flex-1">{item.label}</span>
              {!!item.badge && (
                <span
                  className={cn(
                    "min-w-5 rounded-full px-1.5 text-center text-[0.7rem] font-semibold leading-5 tabular-nums",
                    active ? "bg-paper text-ink" : "bg-clay text-paper",
                  )}
                >
                  {item.badge}
                  <span className="sr-only"> need attention</span>
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Footer({ user }: { user: { name: string; email: string; role: string } }) {
  return (
    <div className="space-y-1 border-t border-line pt-4">
      <Link href="/" target="_blank" className="flex h-9 items-center gap-3 rounded-md px-3 text-sm text-ink-2 hover:bg-stone/70 hover:text-ink">
        <ExternalLink className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        View store<span className="sr-only"> (opens in a new tab)</span>
      </Link>
      <div className="flex items-center gap-3 px-3 pt-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-moss text-xs font-semibold uppercase text-paper" aria-hidden="true">
          {user.name.slice(0, 1)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{user.name}</p>
          <p className="truncate text-xs capitalize text-muted">{user.role}</p>
        </div>
        <form action={adminLogout}>
          <button type="submit" className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-2 hover:bg-stone hover:text-ink" aria-label="Sign out" title="Sign out">
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
}

export function AdminShell({ items, user, children }: { items: NavItem[]; user: { name: string; email: string; role: string }; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-h-dvh">
      <a
        href="#admin-main"
        className="sr-only z-[70] rounded-full bg-ink px-5 py-3 text-sm text-paper focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-paper-2 px-3 py-5 lg:flex">
        <div className="mb-6 flex items-center gap-2 px-3">
          <Logo />
          <span className="rounded-full bg-stone px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wider text-ink-2">Admin</span>
        </div>
        <nav aria-label="Admin" className="flex-1 overflow-y-auto">
          <Nav items={items} />
        </nav>
        <Footer user={user} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile / tablet top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-paper/95 px-4 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="-ml-2 inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-paper-2"
            aria-label="Open admin menu"
            aria-expanded={open}
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <Logo />
          <span className="rounded-full bg-stone px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wider text-ink-2">Admin</span>
        </header>
        <Sheet open={open} onClose={() => setOpen(false)} side="left" title="Admin menu" titleId="admin-menu-title">
          <nav aria-label="Admin" className="flex flex-1 flex-col justify-between overflow-y-auto p-3">
            <Nav items={items} onNavigate={() => setOpen(false)} />
            <Footer user={user} />
          </nav>
        </Sheet>

        <main id="admin-main" tabIndex={-1} className="flex-1 px-4 py-6 outline-none sm:px-6 lg:px-10 lg:py-8">
          {children}
        </main>
      </div>
      <Toaster />
      <ConfirmHost />
    </div>
  );
}
