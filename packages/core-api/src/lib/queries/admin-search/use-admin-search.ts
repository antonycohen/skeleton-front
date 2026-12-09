import { ReadAdminSearchResult } from '@skeleton/core-api-models';
import { keepPreviousData, useQuery, UseQueryOptions } from '@tanstack/react-query';
import { ApiError, skeletonApi } from '../../api';

export const adminSearch = async (q: string, limit?: number): Promise<ReadAdminSearchResult> =>
  await skeletonApi.adminSearch.search(q, limit);

/**
 * The back office's search for a text (debounced by the caller). Off for an empty text. The previous
 * hits stay while the next ones load, so the palette's list does not flash empty between keystrokes.
 */
export const useAdminSearch = (
  q: string,
  options?: Omit<UseQueryOptions<ReadAdminSearchResult, ApiError>, 'queryKey' | 'queryFn'>,
) =>
  useQuery({
    queryKey: ['admin-search', q],
    queryFn: () => adminSearch(q),
    enabled: q.trim().length > 0,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    ...options,
  });
