import { useMutation, useQueryClient } from '@tanstack/react-query';
import { backend } from '../api/backend';
import type { NoSecretsRequest } from '../types/noSecrets';

interface UpdatePayload {
  id: string;
  updates: Partial<NoSecretsRequest>;
}

export function useUpdateRequest() {
  const queryClient = useQueryClient();

  return useMutation<NoSecretsRequest, Error, UpdatePayload>({
    mutationFn: async ({ id, updates }) => {
      const result = await backend.updateRequest(id, updates);
      if (!result) throw new Error(`Request ${id} not found`);
      return result;
    },
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['ns-requests'] });
      queryClient.setQueryData(['ns-request', updated.id], updated);
    },
  });
}
