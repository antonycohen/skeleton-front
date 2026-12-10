import { ReadLlmAgentRun } from '@skeleton/core-api-models';
import { useQuery, UseQueryOptions } from '@tanstack/react-query';
import { ApiCollectionResponse, GetCollectionQueryParams } from '../../types';
import { ApiError, skeletonApi } from '../../api';
import { GetLlmAgentRunsFilter } from '../../endpoints/llm-observability';

export type { GetLlmAgentRunsFilter } from '../../endpoints/llm-observability';

export const getLlmAgentRuns = async (
  params: GetCollectionQueryParams<ReadLlmAgentRun, GetLlmAgentRunsFilter>,
): Promise<ApiCollectionResponse<ReadLlmAgentRun>> => {
  return await skeletonApi.llmObservability.getLlmAgentRuns(params);
};

export const useGetLlmAgentRuns = (
  params: GetCollectionQueryParams<ReadLlmAgentRun, GetLlmAgentRunsFilter>,
  options?: Omit<UseQueryOptions<ApiCollectionResponse<ReadLlmAgentRun>, ApiError>, 'queryKey'>,
) =>
  useQuery({
    queryKey: ['llm-agent-runs', params],
    queryFn: () => getLlmAgentRuns(params),
    ...options,
  });
