import { useQuery } from '@tanstack/react-query';
import { backend } from '../api/backend';
import type { NoSecretsRequest } from '../types/noSecrets';

export function useRequests() {
  return useQuery<NoSecretsRequest[]>({
    queryKey: ['ns-requests'],
    queryFn: () => backend.getAllRequests(),
    staleTime: 0, // always refetch so mutations appear immediately
    refetchInterval: 30_000, // poll every 30s for new data
  });
}
