import { Clock, Mail, MapPin } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ContactForm } from "@/components/contact/contact-form";
import { Breadcrumbs } from "@/components/ui/misc";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact us",
  description: "Questions about an order, a product or a return? Get in touch with the Sorrel team — we reply within one working day.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <div className="container-x pb-24 pt-6 md:pt-8">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Contact" }]} />
      <div className="mt-6 grid gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-4">
          <h1 className="heading-display text-[2.4rem] leading-[1.05] md:text-[3rem]">Get in touch</h1>
          <p className="mt-4 text-ink-2">
            We&apos;re a small team and we read everything. Many answers are already in our{" "}
            <Link href="/help/faq" className="link-underline">
              FAQ
            </Link>
            .
          </p>
          <ul className="mt-8 space-y-5 text-sm">
            <li className="flex gap-3">
              <Mail className="mt-0.5 h-5 w-5 shrink-0 text-muted" strokeWidth={1.5} aria-hidden="true" />
              <span>
                <span className="block font-medium">Email</span>
                <a href={`mailto:${site.email}`} className="link-underline text-ink-2">
                  {site.email}
                </a>
              </span>
            </li>
            <li className="flex gap-3">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-muted" strokeWidth={1.5} aria-hidden="true" />
              <span>
                <span className="block font-medium">Hours</span>
                <span className="text-ink-2">Monday to Friday, 9am – 5pm ET</span>
              </span>
            </li>
            <li className="flex gap-3">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-muted" strokeWidth={1.5} aria-hidden="true" />
              <span>
                <span className="block font-medium">Studio &amp; returns</span>
                <span className="text-ink-2">
                  Sorrel Home, 210 Water Street
                  <br />
                  Brooklyn, NY 11201
                </span>
              </span>
            </li>
          </ul>
        </div>
        <div className="lg:col-span-7 lg:col-start-6">
          <ContactForm />
        </div>
      </div>
    </div>
  );
}
