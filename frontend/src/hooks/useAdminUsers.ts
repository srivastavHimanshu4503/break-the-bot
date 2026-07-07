import { useQuery } from "@tanstack/react-query";

import { queryKeys } from "@/src/hooks/keys";
import { adminUserService } from "@/src/services/adminUserService";

/** Fetches the participant list for the admin user-management page. */
export function useAdminUsers() {
  return useQuery({
    queryKey: queryKeys.adminUsers,
    queryFn: adminUserService.listParticipants,
  });
}
