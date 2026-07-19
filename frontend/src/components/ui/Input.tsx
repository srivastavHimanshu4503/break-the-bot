import { forwardRef } from "react";

import { cn } from "@/src/lib/cn";

const FIELD =
  "w-full rounded-md border border-border bg-surface-2 px-3 py-2 text-sm text-foreground " +
  "placeholder:text-subtle-foreground transition-colors hover:border-border-strong " +
  "disabled:cursor-not-allowed disabled:opacity-60";

/** Text input primitive (design system). Inherits the global focus-visible ring. */
export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return <input ref={ref} className={cn(FIELD, className)} {...props} />;
  },
);

export { FIELD as fieldClassName };
