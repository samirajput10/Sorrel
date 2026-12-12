/**
 * Dependency-free validators shared by client forms (instant feedback) and
 * server actions (authoritative checks). Every validator returns a map of
 * field name to message; an empty map means valid.
 */

export type FieldErrors<K extends string = string> = Partial<Record<K, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const COUNTRIES = [
  { code: "US", name: "United States" },
  { code: "CA", name: "Canada" },
  { code: "GB", name: "United Kingdom" },
  { code: "IE", name: "Ireland" },
  { code: "DE", name: "Germany" },
  { code: "FR", name: "France" },
  { code: "NL", name: "Netherlands" },
  { code: "DK", name: "Denmark" },
  { code: "SE", name: "Sweden" },
  { code: "AU", name: "Australia" },
  { code: "NZ", name: "New Zealand" },
] as const;

const COUNTRY_CODES = new Set<string>(COUNTRIES.map((c) => c.code));

export function clean(v: unknown, max = 200): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export function isEmail(v: string): boolean {
  return v.length <= 254 && EMAIL_RE.test(v);
}

export function validateEmail(v: string): string | undefined {
  if (!v) return "Enter your email address.";
  if (!isEmail(v)) return "Enter a valid email address, like name@example.com.";
}

export function validatePassword(v: string): string | undefined {
  if (!v) return "Enter a password.";
  if (v.length < 8) return "Use at least 8 characters.";
  if (v.length > 128) return "Use 128 characters or fewer.";
  if (!/[A-Za-z]/.test(v) || !/\d/.test(v)) return "Include at least one letter and one number.";
}

export function validateName(v: string, label = "name"): string | undefined {
  if (!v) return `Enter your ${label}.`;
  if (v.length > 80) return `Your ${label} must be 80 characters or fewer.`;
}

// ------------------------------------------------------------- checkout

export interface CheckoutFields {
  email: string;
  phone: string;
  firstName: string;
  lastName: string;
  address1: string;
  address2: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
  shippingMethod: string;
  paymentMethod: string;
  cardName: string;
  cardNumber: string;
  cardExpiry: string;
  cardCvc: string;
}

export type CheckoutField = keyof CheckoutFields;

const POSTAL: Record<string, RegExp> = {
  US: /^\d{5}(-\d{4})?$/,
  CA: /^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/,
  GB: /^[A-Za-z]{1,2}\d[A-Za-z\d]?\s*\d[A-Za-z]{2}$/,
  DE: /^\d{5}$/,
  FR: /^\d{5}$/,
  NL: /^\d{4}\s?[A-Za-z]{2}$/,
  AU: /^\d{4}$/,
  NZ: /^\d{4}$/,
  DK: /^\d{4}$/,
  SE: /^\d{3}\s?\d{2}$/,
};

export function digitsOnly(v: string): string {
  return v.replace(/\D/g, "");
}

export function luhn(num: string): boolean {
  let sum = 0;
  let dbl = false;
  for (let i = num.length - 1; i >= 0; i--) {
    let d = num.charCodeAt(i) - 48;
    if (dbl) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    dbl = !dbl;
  }
  return num.length > 0 && sum % 10 === 0;
}

export function cardBrand(num: string): string {
  const n = digitsOnly(num);
  if (/^4/.test(n)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(n)) return "Mastercard";
  if (/^3[47]/.test(n)) return "American Express";
  if (/^6(011|5)/.test(n)) return "Discover";
  return "Card";
}

export function formatCardNumber(v: string): string {
  const d = digitsOnly(v).slice(0, 19);
  return d.replace(/(.{4})/g, "$1 ").trim();
}

export function formatExpiry(v: string): string {
  const d = digitsOnly(v).slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)} / ${d.slice(2)}` : d;
}

export function validateCheckout(f: CheckoutFields, now = new Date()): FieldErrors<CheckoutField> {
  const e: FieldErrors<CheckoutField> = {};
  const emailErr = validateEmail(f.email);
  if (emailErr) e.email = emailErr;
  if (f.phone && !/^[+()\d\s.-]{7,20}$/.test(f.phone)) e.phone = "Enter a valid phone number.";
  if (!f.firstName) e.firstName = "Enter your first name.";
  if (!f.lastName) e.lastName = "Enter your last name.";
  if (!f.address1) e.address1 = "Enter your street address.";
  if (!f.city) e.city = "Enter your city.";
  if (!COUNTRY_CODES.has(f.country)) e.country = "Choose a country we ship to.";
  if ((f.country === "US" || f.country === "CA" || f.country === "AU") && !f.region) e.region = "Enter your state or province.";
  if (!f.postalCode) e.postalCode = "Enter your postal code.";
  else if (POSTAL[f.country] && !POSTAL[f.country].test(f.postalCode)) e.postalCode = "Check the postal code format.";
  if (f.shippingMethod !== "standard" && f.shippingMethod !== "express") e.shippingMethod = "Choose a delivery method.";

  if (f.paymentMethod === "card") {
    const num = digitsOnly(f.cardNumber);
    if (!f.cardName) e.cardName = "Enter the name on the card.";
    if (!num) e.cardNumber = "Enter your card number.";
    else if (num.length < 13 || num.length > 19 || !luhn(num)) e.cardNumber = "This card number is not valid.";
    const exp = digitsOnly(f.cardExpiry);
    if (exp.length !== 4) e.cardExpiry = "Use the format MM / YY.";
    else {
      const mm = Number(exp.slice(0, 2));
      const yy = 2000 + Number(exp.slice(2));
      const endOfMonth = new Date(Date.UTC(yy, mm, 1));
      if (mm < 1 || mm > 12) e.cardExpiry = "Enter a valid month.";
      else if (endOfMonth <= now) e.cardExpiry = "This card has expired.";
    }
    const cvc = digitsOnly(f.cardCvc);
    const amex = cardBrand(num) === "American Express";
    if (!(amex ? cvc.length === 4 : cvc.length === 3)) e.cardCvc = amex ? "Enter the 4-digit code." : "Enter the 3-digit code.";
  } else if (f.paymentMethod !== "cod") {
    e.paymentMethod = "Choose a payment method.";
  }
  return e;
}
