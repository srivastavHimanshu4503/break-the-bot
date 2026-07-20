import { LoadingSkeleton } from "@/src/components/LoadingSkeleton";
import { PageContainer } from "@/src/components/layout";

/** Route-transition fallback shown while a segment streams in. Uses the shared skeleton. */
export default function Loading() {
  return (
    <PageContainer size="lg">
      <LoadingSkeleton />
    </PageContainer>
  );
}
