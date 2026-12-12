import type { ComponentProps, ReactNode } from "react";

import { cn } from "./cn";

const control =
  "block w-full rounded-sm border bg-white px-3.5 text-[0.95rem] text-ink placeholder:text-muted/80 transition-colors focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-ink/15 disabled:bg-paper-2";

export function controlClass(invalid?: boolean, className?: string) {
  return cn(control, invalid ? "border-danger focus:border-danger" : "border-line-strong focus:border-ink", className);
}

interface FieldProps {
  id: string;
  label: string;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
  className?: string;
  children?: ReactNode;
}

export function Field({ id, label, error, hint, optional, className, children }: FieldProps) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
        {optional && <span className="font-normal text-muted"> (optional)</span>}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

type InputProps = ComponentProps<"input"> & { label: string; error?: string; hint?: ReactNode; optional?: boolean; wrapperClassName?: string };

export function Input({ id, label, error, hint, optional, wrapperClassName, className, ...rest }: InputProps) {
  const fid = id ?? rest.name!;
  const describedBy = error ? `${fid}-error` : hint ? `${fid}-hint` : undefined;
  return (
    <Field id={fid} label={label} error={error} hint={hint} optional={optional} className={wrapperClassName}>
      <input
        id={fid}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={controlClass(!!error, cn("h-12", className))}
        {...rest}
      />
    </Field>
  );
}

type SelectProps = ComponentProps<"select"> & { label: string; error?: string; wrapperClassName?: string };

export function Select({ id, label, error, wrapperClassName, className, children, ...rest }: SelectProps) {
  const fid = id ?? rest.name!;
  return (
    <Field id={fid} label={label} error={error} className={wrapperClassName}>
      <select
        id={fid}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${fid}-error` : undefined}
        className={controlClass(
          !!error,
          cn(
            "h-12 appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%2212%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%231c1b19%22 stroke-width=%222%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[right_0.9rem_center] bg-no-repeat pr-9",
            className,
          ),
        )}
        {...rest}
      >
        {children}
      </select>
    </Field>
  );
}
