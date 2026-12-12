import { Suspense } from "react";

import { AdminShell, type NavItem } from "@/components/admin/shell";
import { can, requireAdmin, type Permission } from "@/lib/server/auth";
import { countOrdersByStatus } from "@/lib/server/data/orders";
import { ensureReady } from "@/lib/server/data/seed";

const NAV: (NavItem & { permission: Permission })[] = [
  { href: "/admin", label: "Dashboard", icon: "dashboard", permission: "dashboard:view" },
  { href: "/admin/orders", label: "Orders", icon: "orders", permission: "orders:view" },
  { href: "/admin/products", label: "Products", icon: "products", permission: "products:edit" },
  { href: "/admin/categories", label: "Categories", icon: "categories", permission: "categories:edit" },
  { href: "/admin/inventory", label: "Inventory", icon: "inventory", permission: "inventory:edit" },
  { href: "/admin/customers", label: "Customers", icon: "customers", permission: "customers:view" },
  { href: "/admin/analytics", label: "Sales & reports", icon: "analytics", permission: "analytics:view" },
  { href: "/admin/team", label: "Team", icon: "team", permission: "team:manage" },
];

/** Every admin page is gated here and again in the page itself (layouts don't re-run on client navigation). */
async function Panel({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  await ensureReady();
  const counts = await countOrdersByStatus();
  const items = NAV.filter((n) => can(admin.role, n.permission)).map((n) => ({
    href: n.href,
    label: n.label,
    icon: n.icon,
    ...(n.href === "/admin/orders" ? { badge: counts.pending } : {}),
  }));
  return (
    <AdminShell items={items} user={{ name: admin.name, email: admin.email, role: admin.role }}>
      {children}
    </AdminShell>
  );
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh" aria-busy="true" aria-label="Loading admin">
      <div className="hidden w-60 shrink-0 border-r border-line bg-paper-2 p-5 lg:block">
        <div className="skeleton mb-8 h-6 w-28" />
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="skeleton mb-2 h-9" />
        ))}
      </div>
      <div className="flex-1 p-6 lg:p-10">
        <div className="skeleton mb-6 h-9 w-56" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="skeleton h-28 rounded-lg" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <Panel>{children}</Panel>
    </Suspense>
  );
}
