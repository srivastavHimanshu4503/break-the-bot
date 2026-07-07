import { useMutation, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "@/src/hooks/keys";
import { adminUserService } from "@/src/services/adminUserService";

/** Creates a participant and refreshes the participant list on success. */
export function useCreateParticipant() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: { username: string; displayName?: string }) =>
      adminUserService.createParticipant(vars.username, vars.displayName),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminUsers });
    },
  });
}
