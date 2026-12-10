import { ReadLlmAgentRun } from '@skeleton/core-api-models';
import { useQuery, UseQueryOptions } from '@tanstack/react-query';
import { GetQueryByIdParams } from '../../types';
import { ApiError, skeletonApi } from '../../api';

export const getLlmAgentRunById = async (
  params: GetQueryByIdParams<ReadLlmAgentRun>,
): Promise<ReadLlmAgentRun> => {
  return await skeletonApi.llmObservability.getLlmAgentRun(params);
};

export const useGetLlmAgentRunById = (
  params: GetQueryByIdParams<ReadLlmAgentRun>,
  options?: Omit<UseQueryOptions<ReadLlmAgentRun, ApiError>, 'queryKey'>,
) =>
  useQuery({
    queryKey: ['llm-agent-run', params.id, params.fields],
    queryFn: () => getLlmAgentRunById(params),
    ...options,
  });
