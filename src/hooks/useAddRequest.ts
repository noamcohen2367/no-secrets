import { useMutation, useQueryClient } from '@tanstack/react-query';
import { backend } from '../api/backend';
import type { NoSecretsRequest } from '../types/noSecrets';

export function useAddRequest() {
  const queryClient = useQueryClient();

  return useMutation<NoSecretsRequest, Error, NoSecretsRequest>({
    mutationFn: (req) => backend.addRequest(req),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['ns-requests'] });
    },
  });
}
