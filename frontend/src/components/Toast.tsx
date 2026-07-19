import { CheckCircle2, AlertCircle } from "lucide-react";

import { cn } from "@/src/lib/cn";

/** A single toast notification (presentational). Token-driven success/error styling. */
export function Toast({
  message,
  variant = "success",
}: {
  message: string;
  variant?: "success" | "error";
}) {
  const styles: Record<string, string> = {
    success: "border-success/30 bg-success/10 text-success-foreground",
    error: "border-danger/30 bg-danger/10 text-danger-foreground",
  };
  const Icon = variant === "success" ? CheckCircle2 : AlertCircle;
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "pointer-events-auto flex items-center gap-2 rounded-lg border px-4 py-2 text-sm shadow-elevated animate-scale-in",
        styles[variant],
      )}
    >
      <Icon className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
      {message}
    </div>
  );
}
