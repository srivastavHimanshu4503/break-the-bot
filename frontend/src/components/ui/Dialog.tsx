"use client";

import { useEffect, useRef } from "react";

import { cn } from "@/src/lib/cn";

/**
 * Dialog primitive (design system): a centered modal with a blurred scrim, soft elevation, and
 * a subtle scale-in. Presentational + controlled — the caller renders it conditionally and owns
 * open/close. Escape and scrim-click call `onClose`; focus moves to the panel on open.
 */
export function Dialog({
  title,
  description,
  children,
  footer,
  onClose,
  className,
}: {
  title: string;
  description?: string;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  onClose: () => void;
  className?: string;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    panelRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-overlay/70 p-4 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={cn(
          "mt-12 w-full max-w-lg rounded-xl border border-border bg-surface shadow-overlay outline-none animate-scale-in",
          className,
        )}
      >
        <div className="space-y-1 border-b border-border p-5">
          <h2 className="text-base font-semibold text-foreground">{title}</h2>
          {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
        </div>
        {children ? <div className="p-5">{children}</div> : null}
        {footer ? (
          <div className="flex items-center justify-end gap-2 border-t border-border p-5">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}
