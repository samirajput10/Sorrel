import { Lock } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { CheckoutForm } from "@/components/checkout/checkout-form";
import { getCurrentUser } from "@/lib/server/auth";
import { listOrdersByUser } from "@/lib/server/data/orders";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false },
};

async function CheckoutWithUser() {
  const user = await getCurrentUser();
  if (!user) return <CheckoutForm defaults={{ signedIn: false }} />;
  const [last] = await listOrdersByUser(user.id, 1);
  const [firstName, ...rest] = user.name.split(" ");
  const a = last?.shippingAddress;
  return (
    <CheckoutForm
      defaults={{
        signedIn: true,
        email: user.email,
        firstName: a?.firstName ?? firstName,
        lastName: a?.lastName ?? rest.join(" "),
        address: a
          ? { address1: a.address1, address2: a.address2, city: a.city, region: a.region, postalCode: a.postalCode, country: a.country, phone: a.phone }
          : undefined,
      }}
    />
  );
}

function CheckoutSkeleton() {
  return (
    <div className="grid gap-12 lg:grid-cols-12" role="status" aria-label="Loading checkout">
      <div className="space-y-4 lg:col-span-7" aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="skeleton h-12" />
        ))}
      </div>
      <div className="skeleton h-96 rounded-lg lg:col-span-5" aria-hidden="true" />
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <div className="container-x pb-24 pt-8 md:pt-12">
      <div className="mb-8 flex items-end justify-between gap-4">
        <h1 className="heading-display text-[2.2rem] leading-tight md:text-[2.75rem]">Checkout</h1>
        <p className="flex items-center gap-1.5 pb-2 text-sm text-muted">
          <Lock className="h-4 w-4" aria-hidden="true" /> Secure checkout
        </p>
      </div>
      <Suspense fallback={<CheckoutSkeleton />}>
        <CheckoutWithUser />
      </Suspense>
    </div>
  );
}
