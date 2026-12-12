import Image from "next/image";
import type { ReactNode } from "react";

/** Two-column frame for sign-in and registration. */
export function AuthShell({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="container-x grid gap-12 pb-24 pt-10 md:pt-16 lg:grid-cols-12 lg:gap-16">
      <div className="mx-auto w-full max-w-md lg:col-span-5 lg:mx-0 lg:max-w-none lg:pt-6">
        <h1 className="heading-display text-[2.2rem] leading-tight md:text-[2.6rem]">{title}</h1>
        <p className="mb-8 mt-2 text-muted">{intro}</p>
        {children}
      </div>
      <div className="relative hidden overflow-hidden rounded-lg bg-photo lg:col-span-6 lg:col-start-7 lg:block lg:min-h-[560px]">
        <Image src="/images/scenes/table.jpg" alt="" fill sizes="45vw" quality={70} className="object-cover" />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/55 to-transparent p-8 pt-24 text-paper">
          <p className="heading-display max-w-sm text-2xl leading-snug">Track orders, save favourites and check out faster.</p>
        </div>
      </div>
    </div>
  );
}
