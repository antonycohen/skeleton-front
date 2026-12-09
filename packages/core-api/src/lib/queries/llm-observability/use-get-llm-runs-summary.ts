import { ReadLlmRunSummary } from '@skeleton/core-api-models';
import { useQuery, UseQueryOptions } from '@tanstack/react-query';
import { ApiError, skeletonApi } from '../../api';
import { GetLlmRunsFilter } from '../../endpoints/llm-observability';

export const getLlmRunsSummary = async (filters: GetLlmRunsFilter): Promise<ReadLlmRunSummary> => {
  return await skeletonApi.llmObservability.getLlmRunsSummary(filters);
};

/** The totals of the runs the filters match (back office): what an intent, a workspace or a user cost. */
export const useGetLlmRunsSummary = (
  filters: GetLlmRunsFilter,
  options?: Omit<UseQueryOptions<ReadLlmRunSummary, ApiError>, 'queryKey'>,
) =>
  useQuery({
    queryKey: ['llm-runs', 'summary', filters],
    queryFn: () => getLlmRunsSummary(filters),
    ...options,
  });
