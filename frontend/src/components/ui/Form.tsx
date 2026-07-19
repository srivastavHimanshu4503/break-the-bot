import type { ReactNode } from "react";

import { cn } from "@/src/lib/cn";

/**
 * Form field wrapper (design system): a label with an optional required marker / "(optional)"
 * hint, the control (passed as children), and either helper text or a validation error below it.
 * Centralizes label typography, required indicator, and field spacing so no form re-derives them.
 */
export function Field({
  label,
  htmlFor,
  required,
  optional,
  hint,
  error,
  className,
  children,
}: {
  label: string;
  htmlFor?: string;
  required?: boolean;
  optional?: boolean;
  hint?: string;
  error?: string | null;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label
        htmlFor={htmlFor}
        className="flex items-center gap-1.5 text-sm font-medium text-foreground"
      >
        {label}
        {required ? (
          <span className="text-danger" aria-hidden="true">
            *
          </span>
        ) : null}
        {optional ? <span className="font-normal text-subtle-foreground">(optional)</span> : null}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-xs text-danger-foreground">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-subtle-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

/** Consistent action row for form footers (buttons aligned with a standard gap). */
export function FormActions({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <div className={cn("flex items-center gap-2 pt-1", className)}>{children}</div>;
}

/** Inline form-level feedback line (success or error), token-driven. */
export function FormMessage({
  tone = "error",
  children,
}: {
  tone?: "success" | "error";
  children: ReactNode;
}) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "text-sm",
        tone === "success" ? "text-success-foreground" : "text-danger-foreground",
      )}
    >
      {children}
    </p>
  );
}
