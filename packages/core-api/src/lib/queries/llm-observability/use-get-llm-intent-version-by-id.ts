import { ReadLlmIntentVersion } from '@skeleton/core-api-models';
import { useQuery, UseQueryOptions } from '@tanstack/react-query';
import { GetQueryByIdParams } from '../../types';
import { ApiError, skeletonApi } from '../../api';

export const getLlmIntentVersionById = async (
  params: GetQueryByIdParams<ReadLlmIntentVersion>,
): Promise<ReadLlmIntentVersion> => {
  return await skeletonApi.llmObservability.getLlmIntentVersion(params);
};

export const useGetLlmIntentVersionById = (
  params: GetQueryByIdParams<ReadLlmIntentVersion>,
  options?: Omit<UseQueryOptions<ReadLlmIntentVersion, ApiError>, 'queryKey'>,
) =>
  useQuery({
    queryKey: ['llm-intent-version', params.id, params.fields],
    queryFn: () => getLlmIntentVersionById(params),
    ...options,
  });
