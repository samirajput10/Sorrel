import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { LoginForm } from "@/components/account/auth-form";
import { AuthShell } from "@/components/account/auth-shell";
import { getCurrentUser } from "@/lib/server/auth";
import { safeNextParam } from "@/lib/server/next-param";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false },
};

async function Form({ searchParams }: { searchParams: PageProps<"/account/login">["searchParams"] }) {
  const next = safeNextParam((await searchParams).next);
  if (await getCurrentUser()) redirect(next);
  return <LoginForm next={next} />;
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

export default function Page({ searchParams }: PageProps<"/account/login">) {
  return (
    <AuthShell title="Sign in" intro="Welcome back. Sign in to see your orders and saved pieces.">
      <Suspense fallback={<FormSkeleton />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
