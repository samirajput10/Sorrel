import Link from "next/link";
import type { ComponentProps } from "react";

import { cn } from "./cn";

type Variant = "primary" | "secondary" | "outline" | "ghost" | "light";
type Size = "sm" | "md" | "lg" | "icon";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-medium transition-[background-color,color,border-color,box-shadow,transform] duration-200 ease-out-soft select-none active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2";

const variants: Record<Variant, string> = {
  primary: "bg-ink text-paper hover:bg-ink-2 focus-visible:outline-ink",
  secondary: "bg-moss text-paper hover:bg-moss-2 focus-visible:outline-moss",
  outline: "border border-line-strong bg-transparent text-ink hover:border-ink hover:bg-paper-2",
  ghost: "text-ink hover:bg-paper-2",
  light: "bg-paper text-ink hover:bg-white",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-4 text-sm",
  md: "h-11 px-6 text-sm",
  lg: "h-13 px-8 text-[0.95rem]",
  icon: "h-10 w-10",
};

export function buttonClass({
  variant = "primary",
  size = "md",
  full,
  className,
}: { variant?: Variant; size?: Size; full?: boolean; className?: string } = {}) {
  return cn(base, variants[variant], sizes[size], full && "w-full", className);
}

type ButtonProps = ComponentProps<"button"> & { variant?: Variant; size?: Size; full?: boolean };

export function Button({ variant, size, full, className, type = "button", ...rest }: ButtonProps) {
  return <button type={type} className={buttonClass({ variant, size, full, className })} {...rest} />;
}

type LinkButtonProps = ComponentProps<typeof Link> & { variant?: Variant; size?: Size; full?: boolean };

export function LinkButton({ variant, size, full, className, ...rest }: LinkButtonProps) {
  return <Link className={buttonClass({ variant, size, full, className })} {...rest} />;
}
