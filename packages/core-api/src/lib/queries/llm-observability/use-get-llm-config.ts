import { ReadLlmConfig } from '@skeleton/core-api-models';
import { useQuery, UseQueryOptions } from '@tanstack/react-query';
import { ApiError, skeletonApi } from '../../api';

export const getLlmConfig = async (): Promise<ReadLlmConfig> => {
  return await skeletonApi.llmObservability.getLlmConfig();
};

/** The LLM configuration as it runs on this environment (back office). */
export const useGetLlmConfig = (
  options?: Omit<UseQueryOptions<ReadLlmConfig, ApiError>, 'queryKey'>,
) =>
  useQuery({
    queryKey: ['llm-config'],
    queryFn: getLlmConfig,
    ...options,
  });
