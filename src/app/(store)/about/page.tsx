import type { Metadata } from "next";
import Image from "next/image";

import { LinkButton } from "@/components/ui/button";
import { Breadcrumbs } from "@/components/ui/misc";

export const metadata: Metadata = {
  title: "About us",
  description: "Sorrel works with small independent studios to make ceramics, glass, lighting and objects for everyday use.",
  alternates: { canonical: "/about" },
};

const PRINCIPLES = [
  {
    title: "Small batches",
    body: "We order in runs of fifty to a few hundred, so studios can work at a sustainable pace and nothing sits in a warehouse for years.",
  },
  {
    title: "Named makers",
    body: "Every product page tells you where a piece was made. We visit the studios we work with and pay on order, not on sale.",
  },
  {
    title: "Made for use",
    body: "Our lighting takes standard bulbs, we sell spare parts, and every care guide says plainly what can go in the dishwasher. Beautiful things should earn their place.",
  },
];

export default function AboutPage() {
  return (
    <div className="pb-24 pt-6 md:pt-8">
      <div className="container-x">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "About" }]} />
        <header className="mt-6 grid gap-8 lg:grid-cols-12">
          <h1 className="heading-display text-[2.4rem] leading-[1.05] md:text-[3.2rem] lg:col-span-6">
            Objects for slower days
          </h1>
          <p className="text-lg text-ink-2 lg:col-span-5 lg:col-start-8 lg:pt-3">
            Sorrel began in 2019 as a market stall selling a single run of stoneware mugs. Today we work with fourteen independent
            studios across Europe and Japan, but the idea is the same: fewer, better things for the
            rooms you actually live in.
          </p>
        </header>
      </div>
      <div className="container-x mt-12">
        <div className="relative aspect-[3/2] overflow-hidden rounded-lg bg-photo md:aspect-[21/9]">
          <Image src="/images/scenes/table.jpg" alt="A table set with Sorrel ceramics and glassware in afternoon light" fill sizes="(min-width: 1440px) 1360px, 100vw" quality={70} className="object-cover" />
        </div>
      </div>
      <section aria-labelledby="principles-title" className="container-x mt-20">
        <h2 id="principles-title" className="heading-display mb-10 text-[1.75rem] md:text-[2.1rem]">
          How we work
        </h2>
        <div className="grid gap-10 md:grid-cols-3">
          {PRINCIPLES.map((p, i) => (
            <div key={p.title} className="border-t border-line-strong pt-5">
              <p className="mb-3 font-serif text-sm text-clay">0{i + 1}</p>
              <h3 className="mb-2 text-lg font-medium">{p.title}</h3>
              <p className="text-muted">{p.body}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="container-x mt-20 grid items-center gap-10 lg:grid-cols-12">
        <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-photo lg:col-span-6">
          <Image src="/images/scenes/lighting.jpg" alt="Sorrel lamps glowing on a sideboard" fill sizes="(min-width: 1024px) 50vw, 100vw" quality={70} className="object-cover" />
        </div>
        <div className="lg:col-span-5 lg:col-start-8">
          <h2 className="heading-display text-[1.75rem] leading-tight md:text-[2.1rem]">Built to last, and to be repaired</h2>
          <p className="mt-4 text-ink-2">
            Chipped a mug? Lost a lampshade? Write to us. We keep spare parts for every lamp we&apos;ve sold and a small
            stock of seconds for replacements, and our care guides explain how to keep wood, marble and glaze looking their best.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton href="/shop">Shop the collection</LinkButton>
            <LinkButton href="/help/care" variant="outline">
              Read the care guide
            </LinkButton>
          </div>
        </div>
      </section>
    </div>
  );
}
