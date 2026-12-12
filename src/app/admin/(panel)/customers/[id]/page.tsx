import { ShoppingBag } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Card, Empty, PageHeader, PageSkeleton, PaymentBadge, StatCard, StatusBadge, td, th } from "@/components/admin/ui";
import { date, dateTime, money } from "@/lib/admin-format";
import { requireAdmin } from "@/lib/server/auth";
import { getCustomer } from "@/lib/server/data/users";
import { storeTimezone } from "@/lib/server/store";

export const metadata: Metadata = { title: "Customer" };

async function Customer({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = await requireAdmin("customers:view", `/admin/customers/${id}`);
  if (!/^[A-Za-z0-9_-]{4,64}$/.test(id)) notFound();
  const data = await getCustomer(id);
  if (!data) notFound();
  const tz = storeTimezone();
  const { user, orders, stats } = data;
  const canOrders = admin.permissions.includes("orders:view");
  const lastAddress = orders.find((o) => o.shippingAddress?.address1)?.shippingAddress;

  return (
    <>
      <PageHeader title={user.name} back={{ href: "/admin/customers", label: "Customers" }} description={user.role === "customer" ? "Customer" : user.role === "admin" ? "Administrator" : "Staff"} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Orders" value={stats.orders} />
        <StatCard label="Total spend" value={money(stats.spend)} hint="Paid orders, less refunds" />
        <StatCard label="Average order" value={stats.aov ? money(stats.aov) : "—"} />
        <StatCard label="Last order" value={stats.lastOrderAt ? date(stats.lastOrderAt, tz) : "—"} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Card title="Order history" bodyClassName="p-0">
          {orders.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                <thead>
                  <tr>
                    <th className={th}>Order</th>
                    <th className={th}>Date</th>
                    <th className={th}>Status</th>
                    <th className={th}>Payment</th>
                    <th className={`${th} text-right`}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id} className="hover:bg-paper">
                      <td className={td}>
                        {canOrders ? (
                          <Link href={`/admin/orders/${o.id}`} className="font-medium underline-offset-4 hover:underline">
                            #{o.number}
                          </Link>
                        ) : (
                          <span className="font-medium">#{o.number}</span>
                        )}
                        <span className="block text-xs text-muted">
                          {o.items.reduce((n, i) => n + i.quantity, 0)} item{o.items.reduce((n, i) => n + i.quantity, 0) === 1 ? "" : "s"}
                        </span>
                      </td>
                      <td className={`${td} text-ink-2`}>{dateTime(o.createdAt, tz)}</td>
                      <td className={td}>
                        <StatusBadge status={o.status} />
                      </td>
                      <td className={td}>
                        <PaymentBadge status={o.payment.status} />
                      </td>
                      <td className={`${td} text-right tabular-nums`}>
                        {money(o.total)}
                        {o.refundedTotal ? <span className="block text-xs text-muted">−{money(o.refundedTotal)} refunded</span> : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty icon={<ShoppingBag className="h-5 w-5" aria-hidden="true" />} title="No orders yet" />
          )}
        </Card>
        <div className="space-y-6">
          <Card title="Contact">
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-muted">Email</dt>
                <dd>
                  <a href={`mailto:${user.email}`} className="break-all underline underline-offset-4">
                    {user.email}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-muted">Registered</dt>
                <dd>{dateTime(user.createdAt, tz)}</dd>
              </div>
              <div>
                <dt className="text-muted">Last sign-in</dt>
                <dd>{user.lastLoginAt ? dateTime(user.lastLoginAt, tz) : "—"}</dd>
              </div>
            </dl>
          </Card>
          {lastAddress && (
            <Card title="Latest shipping address">
              <address className="text-sm not-italic leading-relaxed">
                {lastAddress.firstName} {lastAddress.lastName}
                <br />
                {lastAddress.address1}
                {lastAddress.address2 ? (
                  <>
                    <br />
                    {lastAddress.address2}
                  </>
                ) : null}
                <br />
                {lastAddress.city}
                {lastAddress.region ? `, ${lastAddress.region}` : ""} {lastAddress.postalCode}
                <br />
                {lastAddress.country}
                {lastAddress.phone ? (
                  <>
                    <br />
                    {lastAddress.phone}
                  </>
                ) : null}
              </address>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

export default function Page(props: PageProps<"/admin/customers/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Customer params={props.params} />
    </Suspense>
  );
}
