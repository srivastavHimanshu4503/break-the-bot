import { useMutation, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "@/src/hooks/keys";
import { profileService } from "@/src/services/profileService";

/**
 * Updates the display name. On success invalidates the profile query and the AuthContext user
 * bootstrap so the change is reflected everywhere. The success toast is surfaced by the page.
 */
export function useUpdateDisplayName() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (displayName: string) => profileService.updateDisplayName(displayName),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.profile }),
        queryClient.invalidateQueries({ queryKey: queryKeys.authMe }),
      ]);
    },
  });
}
