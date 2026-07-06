import { useQuery } from "@tanstack/react-query";

import { queryKeys } from "@/src/hooks/keys";
import { profileService } from "@/src/services/profileService";

/** Fetches the current user's profile (GET /me). */
export function useProfile() {
  return useQuery({
    queryKey: queryKeys.profile,
    queryFn: profileService.getProfile,
  });
}
