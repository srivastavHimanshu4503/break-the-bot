import { useQuery } from "@tanstack/react-query";

import { queryKeys } from "@/src/hooks/keys";
import { adminEventService } from "@/src/services/adminEventService";

/** Fetches all events for the admin event-management page. */
export function useAdminEvents() {
  return useQuery({
    queryKey: queryKeys.adminEvents,
    queryFn: adminEventService.listEvents,
  });
}
