import { LogOut, Package } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { logout } from "@/actions/auth";
import { RecentlyViewed } from "@/components/product/recently-viewed";
import { Button, LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { WishlistView } from "@/components/wishlist/wishlist-view";
import { formatDate, formatPrice, pluralize } from "@/lib/format";
import { STATUS_LABEL } from "@/lib/orders";
import { getCurrentUser } from "@/lib/server/auth";
import { listOrdersByUser } from "@/lib/server/data/orders";
import type { OrderRecord } from "@/lib/server/db/types";

export const metadata: Metadata = {
  title: "Your account",
  robots: { index: false },
};

const PILL: Record<OrderRecord["status"], string> = {
  pending: "bg-clay-soft text-clay",
  processing: "bg-clay-soft text-clay",
  shipped: "bg-moss/10 text-moss",
  delivered: "bg-moss/10 text-moss",
  cancelled: "bg-stone text-muted",
};

function StatusPill({ order }: { order: OrderRecord }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${PILL[order.status]}`}>
      {STATUS_LABEL[order.status]}
    </span>
  );
}

function OrderList({ orders }: { orders: OrderRecord[] }) {
  if (!orders.length) {
    return (
      <EmptyState
        icon={<Package className="h-6 w-6" strokeWidth={1.5} aria-hidden="true" />}
        title="No orders yet"
        action={<LinkButton href="/shop">Start shopping</LinkButton>}
        className="rounded-lg bg-paper-2 py-12"
      >
        When you place an order while signed in, it&apos;ll appear here.
      </EmptyState>
    );
  }
  return (
    <ul className="divide-y divide-line rounded-lg border border-line bg-white">
      {orders.map((o) => {
        const count = o.items.reduce((n, i) => n + i.quantity, 0);
        return (
          <li key={o.id}>
            <Link href={`/order/${o.id}`} className="flex flex-col gap-4 p-4 transition-colors hover:bg-paper-2 sm:flex-row sm:items-center sm:p-5">
              <div className="flex -space-x-3">
                {o.items.slice(0, 3).map((it) => (
                  <div key={`${it.slug}-${it.colorId}-${it.sizeId ?? ""}`} className="relative h-14 w-14 overflow-hidden rounded-md border-2 border-white bg-photo">
                    <Image src={it.image} alt="" fill sizes="56px" quality={70} className="object-cover" />
                  </div>
                ))}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-medium">Order {o.number}</p>
                <p className="text-sm text-muted">
                  {formatDate(o.createdAt)} · {pluralize(count, "item")}
                </p>
              </div>
              <div className="flex items-center justify-between gap-4 sm:justify-end">
                <StatusPill order={o} />
                <span className="font-medium tabular-nums">{formatPrice(o.total)}</span>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

async function Dashboard() {
  const user = await getCurrentUser();
  if (!user) redirect("/account/login?next=/account");
  const orders = await listOrdersByUser(user.id);
  const first = user.name.split(" ")[0];
  // What the customer has actually paid: no cancelled or unpaid orders, net of refunds.
  const spent = orders
    .filter((o) => o.status !== "cancelled" && o.payment.status !== "unpaid" && o.payment.status !== "voided")
    .reduce((n, o) => n + o.total - (o.refundedTotal ?? 0), 0);

  return (
    <>
      <div className="flex flex-col gap-6 border-b border-line pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow mb-2">Your account</p>
          <h1 className="heading-display text-[2.2rem] leading-tight md:text-[2.75rem]">Hello, {first}</h1>
          <p className="mt-1 text-sm text-muted">Member since {formatDate(user.createdAt)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
        {(user.role === "admin" || user.role === "staff") && (
          <LinkButton href="/admin" variant="outline" size="sm">
            Store admin
          </LinkButton>
        )}
        <form action={logout}>
          <Button type="submit" variant="outline" size="sm">
            <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
          </Button>
        </form>
        </div>
      </div>

      <div className="mt-10 grid gap-12 lg:grid-cols-12">
        <section aria-labelledby="orders-title" className="lg:col-span-8">
          <h2 id="orders-title" className="heading-display mb-5 text-2xl">
            Order history
          </h2>
          <OrderList orders={orders} />
        </section>
        <aside className="space-y-6 lg:col-span-4">
          <section aria-labelledby="profile-title" className="rounded-lg bg-paper-2 p-6">
            <h2 id="profile-title" className="heading-display mb-4 text-xl">
              Profile
            </h2>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-muted">Name</dt>
                <dd className="font-medium">{user.name}</dd>
              </div>
              <div>
                <dt className="text-muted">Email</dt>
                <dd className="break-all font-medium">{user.email}</dd>
              </div>
              <div>
                <dt className="text-muted">Orders</dt>
                <dd className="font-medium">
                  {orders.length} {orders.length > 0 && <span className="font-normal text-muted">· {formatPrice(spent)} total</span>}
                </dd>
              </div>
            </dl>
          </section>
          <section className="rounded-lg border border-line p-6 text-sm">
            <h2 className="mb-2 font-medium">Need a hand?</h2>
            <p className="text-muted">
              Questions about an order, a return or a piece you own? Read our{" "}
              <Link href="/help/shipping-returns" className="link-underline text-ink">
                shipping &amp; returns
              </Link>{" "}
              guide or{" "}
              <Link href="/contact" className="link-underline text-ink">
                contact us
              </Link>
              .
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}

function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Loading your account">
      <div className="skeleton h-12 w-64" aria-hidden="true" />
      <div className="mt-10 grid gap-12 lg:grid-cols-12" aria-hidden="true">
        <div className="space-y-3 lg:col-span-8">
          <div className="skeleton h-24 rounded-lg" />
          <div className="skeleton h-24 rounded-lg" />
        </div>
        <div className="skeleton h-56 rounded-lg lg:col-span-4" />
      </div>
    </div>
  );
}

export default function AccountPage() {
  return (
    <div className="container-x pb-24 pt-8 md:pt-12">
      <Suspense fallback={<DashboardSkeleton />}>
        <Dashboard />
      </Suspense>
      <section aria-labelledby="saved-title" className="mt-16">
        <div className="mb-6 flex items-end justify-between">
          <h2 id="saved-title" className="heading-display text-2xl">
            Saved for later
          </h2>
          <Link href="/wishlist" className="link-underline text-sm font-medium">
            Wishlist
          </Link>
        </div>
        <WishlistView limit={4} />
      </section>
      <RecentlyViewed />
    </div>
  );
}
