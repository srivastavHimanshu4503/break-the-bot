import { forwardRef } from "react";

import { cn } from "@/src/lib/cn";
import { fieldClassName } from "@/src/components/ui/Input";

/** Textarea primitive (design system). Shares the Input field styling for consistency. */
export const Textarea = forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...props }, ref) {
  return <textarea ref={ref} className={cn(fieldClassName, "resize-y", className)} {...props} />;
});
