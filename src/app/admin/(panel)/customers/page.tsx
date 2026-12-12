import { Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { ClearFilters, FilterForm, SearchField, SelectField } from "@/components/admin/filter-form";
import { Card, Empty, PageHeader, PageSkeleton, Pagination, td, th, withParams } from "@/components/admin/ui";
import { date, money } from "@/lib/admin-format";
import { requireAdmin } from "@/lib/server/auth";
import { listCustomers, type CustomerSort } from "@/lib/server/data/users";
import { storeTimezone } from "@/lib/server/store";

export const metadata: Metadata = { title: "Customers" };

type SP = Record<string, string | string[] | undefined>;

async function Customers({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin("customers:view", "/admin/customers");
  const tz = storeTimezone();
  const sp = await searchParams;
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : (sp[k] as string | undefined))?.slice(0, 100);
  const q = one("q")?.trim() || undefined;
  const sort = (["oldest", "name"].includes(one("sort") ?? "") ? one("sort") : undefined) as CustomerSort | undefined;
  const res = await listCustomers({ q, sort, page: Number(one("page")) || 1, perPage: 25 });
  const params: Record<string, string> = {};
  if (q) params.q = q;
  if (sort) params.sort = sort;

  return (
    <>
      <PageHeader title="Customers" description={`${res.total.toLocaleString()} ${q ? "matching" : "registered"} customer${res.total === 1 ? "" : "s"}. Spend counts paid orders, less refunds.`} />
      <Card bodyClassName="p-0">
        <div className="border-b border-line p-4">
          <FilterForm action="/admin/customers">
            <SearchField defaultValue={q} placeholder="Name or email…" label="Search customers" />
            <SelectField
              name="sort"
              label="Sort"
              defaultValue={sort}
              options={[
                { value: "", label: "Newest first" },
                { value: "oldest", label: "Oldest first" },
                { value: "name", label: "Name A–Z" },
              ]}
            />
            <ClearFilters href="/admin/customers" show={!!q} />
          </FilterForm>
        </div>
        {res.items.length ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead>
                  <tr>
                    <th className={th}>Customer</th>
                    <th className={th}>Registered</th>
                    <th className={`${th} text-right`}>Orders</th>
                    <th className={`${th} text-right`}>Total spend</th>
                    <th className={th}>Last order</th>
                  </tr>
                </thead>
                <tbody>
                  {res.items.map((c) => (
                    <tr key={c.id} className="hover:bg-paper">
                      <td className={td}>
                        <Link href={`/admin/customers/${c.id}`} className="font-medium underline-offset-4 hover:underline">
                          {c.name}
                        </Link>
                        <span className="block text-xs text-muted">{c.email}</span>
                      </td>
                      <td className={`${td} text-ink-2`}>{date(c.createdAt, tz)}</td>
                      <td className={`${td} text-right tabular-nums`}>{c.orders}</td>
                      <td className={`${td} text-right tabular-nums`}>{money(c.spend)}</td>
                      <td className={`${td} text-ink-2`}>{c.lastOrderAt ? date(c.lastOrderAt, tz) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={res.page} pageCount={res.pageCount} total={res.total} perPage={res.perPage} href={(p) => withParams("/admin/customers", params, { page: p })} />
          </>
        ) : (
          <Empty icon={<Users className="h-5 w-5" aria-hidden="true" />} title={q ? "No customers match" : "No customers yet"}>
            {q ? "Try a different name or email." : "Customers appear here when they create an account."}
          </Empty>
        )}
      </Card>
    </>
  );
}

export default function Page(props: PageProps<"/admin/customers">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Customers searchParams={props.searchParams} />
    </Suspense>
  );
}
