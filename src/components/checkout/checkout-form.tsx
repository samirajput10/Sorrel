"use client";

import { CreditCard, HandCoins, Lock, ShoppingBag } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type ReactNode } from "react";

import { placeOrder } from "@/actions/checkout";
import { OrderTotals } from "@/components/cart/order-totals";
import { PromoCode } from "@/components/cart/promo-code";
import { Button, LinkButton } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Input, Select } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/misc";
import { cart, lineKey, selectSubtotal, useCart } from "@/lib/client/cart";
import { useHydrated } from "@/lib/client/store";
import { toast } from "@/lib/client/toast";
import { formatPrice } from "@/lib/format";
import { computeTotals, SHIPPING_METHODS, shippingCost, type ShippingMethod } from "@/lib/pricing";
import {
  cardBrand,
  COUNTRIES,
  formatCardNumber,
  formatExpiry,
  validateCheckout,
  type CheckoutField,
  type CheckoutFields,
  type FieldErrors,
} from "@/lib/validation";

export interface CheckoutDefaults {
  email?: string;
  firstName?: string;
  lastName?: string;
  address?: Partial<Pick<CheckoutFields, "address1" | "address2" | "city" | "region" | "postalCode" | "country" | "phone">>;
  signedIn: boolean;
}

const ORDER: CheckoutField[] = [
  "email", "phone", "firstName", "lastName", "address1", "address2", "city", "region", "postalCode", "country",
  "shippingMethod", "paymentMethod", "cardName", "cardNumber", "cardExpiry", "cardCvc",
];

function Section({ n, title, children, aside }: { n: number; title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="border-t border-line pt-7 first:border-t-0 first:pt-0" aria-labelledby={`step-${n}`}>
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <h2 id={`step-${n}`} className="flex items-baseline gap-3 text-lg font-medium">
          <span className="text-sm text-muted tabular-nums">{String(n).padStart(2, "0")}</span>
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function OptionCard({
  name,
  value,
  checked,
  onChange,
  title,
  detail,
  right,
  icon,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: () => void;
  title: string;
  detail?: string;
  right?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-center gap-4 rounded-md border bg-white px-4 py-3.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink",
        checked ? "border-ink ring-1 ring-ink" : "border-line-strong hover:border-ink/60",
      )}
    >
      <input type="radio" name={name} value={value} checked={checked} onChange={onChange} className="sr-only" />
      <span
        aria-hidden="true"
        className={cn("flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border", checked ? "border-ink" : "border-line-strong")}
      >
        {checked && <span className="h-2.5 w-2.5 rounded-full bg-ink" />}
      </span>
      {icon}
      <span className="flex-1">
        <span className="block text-sm font-medium">{title}</span>
        {detail && <span className="block text-xs text-muted">{detail}</span>}
      </span>
      {right && <span className="text-sm font-medium">{right}</span>}
    </label>
  );
}

export function CheckoutForm({ defaults }: { defaults: CheckoutDefaults }) {
  const hydrated = useHydrated();
  const router = useRouter();
  const lines = useCart((s) => s.lines);
  const promo = useCart((s) => s.promo);
  const subtotal = useCart(selectSubtotal);
  const [pending, start] = useTransition();
  const [placed, setPlaced] = useState(false);
  const [f, setF] = useState<CheckoutFields>({
    email: defaults.email ?? "",
    phone: defaults.address?.phone ?? "",
    firstName: defaults.firstName ?? "",
    lastName: defaults.lastName ?? "",
    address1: defaults.address?.address1 ?? "",
    address2: defaults.address?.address2 ?? "",
    city: defaults.address?.city ?? "",
    region: defaults.address?.region ?? "",
    postalCode: defaults.address?.postalCode ?? "",
    country: defaults.address?.country ?? "US",
    shippingMethod: "standard",
    paymentMethod: "card",
    cardName: "",
    cardNumber: "",
    cardExpiry: "",
    cardCvc: "",
  });
  const [touched, setTouched] = useState<Partial<Record<CheckoutField, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<FieldErrors<CheckoutField>>({});
  const [lineErrors, setLineErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const clientErrors = validateCheckout(f);
  const errorFor = (k: CheckoutField) => serverErrors[k] ?? (submitted || touched[k] ? clientErrors[k] : undefined);

  const set = (k: CheckoutField) => (e: { target: { value: string } }) => {
    let v = e.target.value;
    if (k === "cardNumber") v = formatCardNumber(v);
    if (k === "cardExpiry") v = formatExpiry(v);
    if (k === "cardCvc") v = v.replace(/\D/g, "").slice(0, 4);
    setF((s) => ({ ...s, [k]: v }));
    if (serverErrors[k]) setServerErrors((s) => ({ ...s, [k]: undefined }));
  };
  const blur = (k: CheckoutField) => () => setTouched((t) => ({ ...t, [k]: true }));
  const field = (k: CheckoutField) => ({ name: k, id: `co-${k}`, value: f[k], onChange: set(k), onBlur: blur(k), error: errorFor(k) });

  if (!hydrated) {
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

  if (!lines.length && !placed) {
    return (
      <EmptyState
        icon={<ShoppingBag className="h-6 w-6" strokeWidth={1.5} />}
        title="Your bag is empty"
        action={<LinkButton href="/shop">Continue shopping</LinkButton>}
        className="rounded-lg border border-line"
      >
        Add something you love, then come back here to check out.
      </EmptyState>
    );
  }

  const method = f.shippingMethod as ShippingMethod;
  const totals = computeTotals(subtotal, method, promo);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setFormError(null);
    const errs = validateCheckout(f);
    const first = ORDER.find((k) => errs[k]);
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`#co-${first}`)?.focus();
      setFormError("Please check the highlighted fields.");
      return;
    }
    start(async () => {
      try {
        const res = await placeOrder({
          fields: f,
          lines: lines.map((l) => ({ slug: l.slug, colorId: l.colorId, sizeId: l.sizeId, quantity: l.quantity })),
          promo,
        });
        if (res.ok) {
          setPlaced(true);
          cart.clear();
          router.push(`/order/${res.orderId}`);
          return;
        }
        setFormError(res.message);
        setServerErrors(res.errors ?? {});
        setLineErrors(res.lineErrors ?? {});
        const firstServer = ORDER.find((k) => res.errors?.[k]);
        if (firstServer) formRef.current?.querySelector<HTMLElement>(`#co-${firstServer}`)?.focus();
        else toast(res.message, { tone: "error" });
      } catch {
        setFormError("We couldn't reach the server. Check your connection and try again — you have not been charged.");
      }
    });
  };

  const brand = cardBrand(f.cardNumber);
  const showRegion = ["US", "CA", "AU"].includes(f.country);

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="grid gap-12 lg:grid-cols-12">
      <div className="space-y-10 lg:col-span-7">
        <Section
          n={1}
          title="Contact"
          aside={
            !defaults.signedIn && (
              <p className="text-sm text-muted">
                Have an account?{" "}
                <Link href="/account/login?next=/checkout" className="link-underline text-ink">
                  Sign in
                </Link>
              </p>
            )
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Input {...field("email")} label="Email" type="email" autoComplete="email" inputMode="email" hint="For your order confirmation and delivery updates." wrapperClassName="sm:col-span-2" required />
            <Input {...field("phone")} label="Phone" type="tel" autoComplete="tel" optional hint="Only used by the courier if there's a delivery problem." wrapperClassName="sm:col-span-2" />
          </div>
        </Section>

        <Section n={2} title="Delivery address">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select {...field("country")} label="Country / region" autoComplete="country" wrapperClassName="sm:col-span-2">
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Input {...field("firstName")} label="First name" autoComplete="given-name" required />
            <Input {...field("lastName")} label="Last name" autoComplete="family-name" required />
            <Input {...field("address1")} label="Address" autoComplete="address-line1" wrapperClassName="sm:col-span-2" required />
            <Input {...field("address2")} label="Apartment, suite, etc." autoComplete="address-line2" optional wrapperClassName="sm:col-span-2" />
            <Input {...field("city")} label="City" autoComplete="address-level2" required />
            {showRegion ? (
              <Input {...field("region")} label={f.country === "US" ? "State" : f.country === "CA" ? "Province" : "State / territory"} autoComplete="address-level1" required />
            ) : (
              <Input {...field("region")} label="County / region" autoComplete="address-level1" optional />
            )}
            <Input {...field("postalCode")} label={f.country === "US" ? "ZIP code" : "Postal code"} autoComplete="postal-code" required />
          </div>
        </Section>

        <Section n={3} title="Delivery method">
          <fieldset className="grid gap-3">
            <legend className="sr-only">Delivery method</legend>
            {(Object.keys(SHIPPING_METHODS) as ShippingMethod[]).map((m) => {
              const cost = shippingCost(totals.subtotal - totals.discount, m);
              return (
                <OptionCard
                  key={m}
                  name="shippingMethod"
                  value={m}
                  checked={f.shippingMethod === m}
                  onChange={() => setF((s) => ({ ...s, shippingMethod: m }))}
                  title={SHIPPING_METHODS[m].label}
                  detail={SHIPPING_METHODS[m].eta}
                  right={cost === 0 ? "Free" : formatPrice(cost)}
                />
              );
            })}
          </fieldset>
        </Section>

        <Section
          n={4}
          title="Payment"
          aside={
            <p className="flex items-center gap-1.5 text-xs text-muted">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" /> Encrypted
            </p>
          }
        >
          <div role="note" className="mb-5 rounded-md border border-dashed border-line-strong bg-paper-2 px-4 py-3 text-xs leading-relaxed text-ink-2">
            <strong className="font-medium text-ink">Test mode:</strong> no real payment is taken and card numbers are never stored. Use{" "}
            <button
              type="button"
              className="font-mono underline underline-offset-2"
              onClick={() => setF((s) => ({ ...s, cardNumber: "4242 4242 4242 4242", cardExpiry: "12 / 30", cardCvc: "123", cardName: s.cardName || `${s.firstName} ${s.lastName}`.trim() }))}
            >
              4242 4242 4242 4242
            </button>{" "}
            with any future expiry date and CVC.
          </div>
          <fieldset className="grid gap-3">
            <legend className="sr-only">Payment method</legend>
            <OptionCard
              name="paymentMethod"
              value="card"
              checked={f.paymentMethod === "card"}
              onChange={() => setF((s) => ({ ...s, paymentMethod: "card" }))}
              title="Credit or debit card"
              detail="Visa, Mastercard, American Express, Discover"
              icon={<CreditCard className="h-5 w-5 text-ink-2" strokeWidth={1.5} aria-hidden="true" />}
            />
            {f.paymentMethod === "card" && (
              <div className="grid gap-4 rounded-md border border-line bg-white/60 p-4 sm:grid-cols-2">
                <Input {...field("cardName")} label="Name on card" autoComplete="cc-name" wrapperClassName="sm:col-span-2" />
                <Input
                  {...field("cardNumber")}
                  label="Card number"
                  autoComplete="cc-number"
                  inputMode="numeric"
                  placeholder="1234 5678 9012 3456"
                  wrapperClassName="sm:col-span-2"
                  hint={f.cardNumber.replace(/\D/g, "").length >= 2 ? brand : undefined}
                />
                <Input {...field("cardExpiry")} label="Expiry date" autoComplete="cc-exp" inputMode="numeric" placeholder="MM / YY" />
                <Input {...field("cardCvc")} label="Security code" autoComplete="cc-csc" inputMode="numeric" placeholder={brand === "American Express" ? "4 digits" : "3 digits"} />
              </div>
            )}
            <OptionCard
              name="paymentMethod"
              value="cod"
              checked={f.paymentMethod === "cod"}
              onChange={() => setF((s) => ({ ...s, paymentMethod: "cod" }))}
              title="Pay on delivery"
              detail="Pay the courier by card or cash when your order arrives. No extra fee."
              icon={<HandCoins className="h-5 w-5 text-ink-2" strokeWidth={1.5} aria-hidden="true" />}
            />
          </fieldset>
        </Section>

        {formError && (
          <p className="rounded-md bg-[#fbeceb] px-4 py-3 text-sm font-medium text-danger" role="alert">
            {formError}
          </p>
        )}

        <div className="lg:hidden">
          <Button type="submit" size="lg" full disabled={pending}>
            <Lock className="h-4 w-4" aria-hidden="true" />
            {pending ? "Placing order…" : `Place order · ${formatPrice(totals.total)}`}
          </Button>
        </div>
      </div>

      <aside className="lg:col-span-5" aria-labelledby="co-summary">
        <div className="space-y-5 rounded-lg bg-paper-2 p-6 lg:sticky lg:top-24">
          <div className="flex items-center justify-between">
            <h2 id="co-summary" className="text-lg font-medium">
              Order summary
            </h2>
            <Link href="/cart" className="text-sm text-muted underline underline-offset-4 hover:text-ink">
              Edit bag
            </Link>
          </div>
          <ul className="max-h-80 divide-y divide-line overflow-y-auto">
            {lines.map((l) => {
              const err = lineErrors[lineKey(l)];
              return (
                <li key={lineKey(l)} className="flex gap-3 py-3">
                  <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-sm bg-photo">
                    <Image src={l.image} alt="" fill sizes="64px" quality={70} className="object-cover" />
                    <span className="absolute -right-0 -top-0 flex h-5 min-w-5 items-center justify-center rounded-bl-sm bg-ink px-1 text-[10px] font-semibold text-paper">
                      {l.quantity}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="font-medium">{l.name}</p>
                    <p className="text-xs text-muted">
                      {[l.colorName, l.sizeName, `Qty ${l.quantity}`].filter(Boolean).join(" · ")}
                    </p>
                    {err && (
                      <p className="mt-1 text-xs font-medium text-danger" role="alert">
                        {err}
                      </p>
                    )}
                  </div>
                  <p className="text-sm tabular-nums">{formatPrice(l.price * l.quantity)}</p>
                </li>
              );
            })}
          </ul>
          <PromoCode />
          <OrderTotals totals={totals} promo={promo} shippingLabel={SHIPPING_METHODS[method].label} />
          <Button type="submit" size="lg" full disabled={pending} className="hidden lg:inline-flex">
            <Lock className="h-4 w-4" aria-hidden="true" />
            {pending ? "Placing order…" : `Place order · ${formatPrice(totals.total)}`}
          </Button>
          <p className="text-center text-xs text-muted">
            By placing your order you agree to our{" "}
            <Link href="/help/terms" className="underline underline-offset-2">
              terms
            </Link>
            .
          </p>
        </div>
      </aside>
    </form>
  );
}
