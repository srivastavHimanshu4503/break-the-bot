import { forwardRef } from "react";

import { cn } from "@/src/lib/cn";
import { Spinner } from "@/src/components/ui/Spinner";

type Variant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "link";
type Size = "sm" | "md" | "icon";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-primary text-primary-foreground shadow-card hover:bg-primary/90",
  secondary: "border border-border bg-surface-2 text-foreground hover:border-border-strong",
  outline: "border border-border text-foreground hover:bg-surface-2",
  ghost: "text-muted-foreground hover:bg-surface-2 hover:text-foreground",
  danger: "bg-danger text-white shadow-card hover:bg-danger/90",
  // Link-style button: no chrome, reads as inline text. Skips size padding/height below.
  link: "text-primary underline-offset-4 hover:underline",
};

const SIZES: Record<Size, string> = {
  sm: "h-8 px-3 text-xs",
  md: "h-9 px-4 text-sm",
  icon: "h-9 w-9",
};

/**
 * Button primitive (design system). Variants + sizes + a built-in loading state. Inherits the
 * global focus-visible ring. Renders a native `<button>`, so any button attribute passes through.
 */
export const Button = forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: Variant;
    size?: Size;
    loading?: boolean;
  }
>(function Button(
  { className, variant = "primary", size = "md", loading = false, disabled, children, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors",
        "disabled:pointer-events-none disabled:opacity-60",
        VARIANTS[variant],
        variant === "link" ? "text-sm" : SIZES[size],
        className,
      )}
      {...props}
    >
      {loading ? <Spinner className="h-4 w-4" /> : null}
      {children}
    </button>
  );
});
