import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { RegisterForm } from "@/components/account/auth-form";
import { AuthShell } from "@/components/account/auth-shell";
import { getCurrentUser } from "@/lib/server/auth";
import { safeNextParam } from "@/lib/server/next-param";

export const metadata: Metadata = {
  title: "Create an account",
  robots: { index: false },
};

async function Form({ searchParams }: { searchParams: PageProps<"/account/register">["searchParams"] }) {
  const next = safeNextParam((await searchParams).next);
  if (await getCurrentUser()) redirect(next);
  return <RegisterForm next={next} />;
}

function FormSkeleton() {
  return (
    <div className="space-y-5" aria-hidden="true">
      <div className="skeleton h-[4.6rem]" />
      <div className="skeleton h-[4.6rem]" />
      <div className="skeleton h-14 rounded-full" />
    </div>
  );
}

export default function Page({ searchParams }: PageProps<"/account/register">) {
  return (
    <AuthShell title="Create an account" intro="Save your wishlist, see your order history and check out faster next time.">
      <Suspense fallback={<FormSkeleton />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
