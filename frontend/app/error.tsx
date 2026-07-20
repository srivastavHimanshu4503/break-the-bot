"use client";

import { useEffect } from "react";
import Link from "next/link";

import { ErrorState } from "@/src/components/ErrorState";
import { PageContainer } from "@/src/components/layout";

/**
 * Route-level error boundary (500-class). `reset()` re-renders the segment to retry. Uses the
 * shared ErrorState for consistent presentation.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Surface the error for observability; Next also reports it server-side.
    console.error(error);
  }, [error]);

  return (
    <PageContainer size="sm">
      <ErrorState message="Something went wrong on our end. Please try again." onRetry={reset} />
      <p className="mt-4 text-center text-sm text-muted-foreground">
        If this keeps happening,{" "}
        <Link href="/" className="text-primary underline-offset-4 hover:underline">
          return home
        </Link>
        .
      </p>
    </PageContainer>
  );
}
