import { cn } from "@/src/lib/cn";

type Variant = "neutral" | "primary" | "info" | "success" | "danger" | "warning" | "muted";

const VARIANTS: Record<Variant, string> = {
  neutral: "border-border bg-surface-2 text-foreground",
  primary: "border-primary/30 bg-primary/10 text-primary",
  info: "border-primary/30 bg-primary/10 text-primary",
  success: "border-success/30 bg-success/10 text-success-foreground",
  danger: "border-danger/30 bg-danger/10 text-danger-foreground",
  warning: "border-warning/30 bg-warning/10 text-warning-foreground",
  muted: "border-border bg-surface text-subtle-foreground",
};

export type BadgeVariant = Variant;

/** Status pill primitive (design system). Token-driven variants. */
export function Badge({
  children,
  variant = "neutral",
  className,
}: {
  children: React.ReactNode;
  variant?: Variant;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium",
        VARIANTS[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
