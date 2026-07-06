import { useQuery } from "@tanstack/react-query";

import { queryKeys } from "@/src/hooks/keys";
import { tierService } from "@/src/services/tierService";

/** Fetches the participant's currently unlocked tiers (empty when not enrolled / no event). */
export function useTiers() {
  return useQuery({
    queryKey: queryKeys.tiers,
    queryFn: tierService.getTiers,
  });
}
