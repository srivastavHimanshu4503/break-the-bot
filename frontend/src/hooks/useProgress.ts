import { useQuery } from "@tanstack/react-query";

import { queryKeys } from "@/src/hooks/keys";
import { progressService } from "@/src/services/progressService";

/** Fetches the caller's progress (or `null` when not enrolled / no live event). */
export function useProgress() {
  return useQuery({
    queryKey: queryKeys.progress,
    queryFn: progressService.getProgress,
  });
}
