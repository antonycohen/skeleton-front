import { ReadLlmRun } from '@skeleton/core-api-models';
import { useQuery, UseQueryOptions } from '@tanstack/react-query';
import { ApiCollectionResponse, GetCollectionQueryParams } from '../../types';
import { ApiError, skeletonApi } from '../../api';
import { GetLlmRunsFilter } from '../../endpoints/llm-observability';

export type { GetLlmRunsFilter } from '../../endpoints/llm-observability';

export const getLlmRuns = async (
  params: GetCollectionQueryParams<ReadLlmRun, GetLlmRunsFilter>,
): Promise<ApiCollectionResponse<ReadLlmRun>> => {
  return await skeletonApi.llmObservability.getLlmRuns(params);
};

export const useGetLlmRuns = (
  params: GetCollectionQueryParams<ReadLlmRun, GetLlmRunsFilter>,
  options?: Omit<UseQueryOptions<ApiCollectionResponse<ReadLlmRun>, ApiError>, 'queryKey'>,
) =>
  useQuery({
    queryKey: ['llm-runs', params],
    queryFn: () => getLlmRuns(params),
    ...options,
  });
