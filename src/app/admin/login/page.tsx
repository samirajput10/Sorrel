import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AdminLoginForm } from "@/components/admin/login-form";
import { Logo } from "@/components/layout/logo";
import { getAdmin } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Sign in" };

async function Form({ searchParams }: { searchParams: PageProps<"/admin/login">["searchParams"] }) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" && sp.next.startsWith("/admin") ? sp.next : "/admin";
  if (await getAdmin()) redirect(next);
  return <AdminLoginForm next={next} />;
}

export default function AdminLoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <main id="main" className="flex flex-1 items-center justify-center px-5 py-16">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo />
          <h1 className="heading-display mt-6 text-[2rem] leading-tight">Store admin</h1>
          <p className="mt-2 text-sm text-muted">Sign in with a staff or administrator account.</p>
        </div>
        <div className="rounded-lg border border-line bg-white p-6 shadow-sm">
          <Suspense
            fallback={
              <div className="space-y-4" aria-hidden="true">
                <div className="skeleton h-[4.6rem]" />
                <div className="skeleton h-[4.6rem]" />
                <div className="skeleton h-12 rounded-full" />
              </div>
            }
          >
            <Form searchParams={searchParams} />
          </Suspense>
        </div>
        <p className="mt-6 text-center text-sm text-muted">
          <Link href="/" className="link-underline">
            Back to the store
          </Link>
        </p>
      </div>
    </main>
  );
}
