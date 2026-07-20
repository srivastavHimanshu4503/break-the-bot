import Link from "next/link";

import { EmptyState } from "@/src/components/EmptyState";
import { PageContainer } from "@/src/components/layout";

/** 404 — an unknown route. Uses the shared EmptyState for a consistent look. */
export default function NotFound() {
  return (
    <PageContainer size="sm">
      <EmptyState
        title="Page not found"
        message="The page you're looking for doesn't exist or may have moved."
        action={
          <Link
            href="/"
            className="inline-flex h-9 items-center justify-center rounded-md border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-surface-2"
          >
            Back to home
          </Link>
        }
      />
    </PageContainer>
  );
}
