import { ReadLlmIntentVersion } from '@skeleton/core-api-models';
import { useQuery, UseQueryOptions } from '@tanstack/react-query';
import { ApiCollectionResponse, GetCollectionQueryParams } from '../../types';
import { ApiError, skeletonApi } from '../../api';
import { GetLlmIntentVersionsFilter } from '../../endpoints/llm-observability';

export type { GetLlmIntentVersionsFilter } from '../../endpoints/llm-observability';

export const getLlmIntentVersions = async (
  params: GetCollectionQueryParams<ReadLlmIntentVersion, GetLlmIntentVersionsFilter>,
): Promise<ApiCollectionResponse<ReadLlmIntentVersion>> => {
  return await skeletonApi.llmObservability.getLlmIntentVersions(params);
};

export const useGetLlmIntentVersions = (
  params: GetCollectionQueryParams<ReadLlmIntentVersion, GetLlmIntentVersionsFilter>,
  options?: Omit<UseQueryOptions<ApiCollectionResponse<ReadLlmIntentVersion>, ApiError>, 'queryKey'>,
) =>
  useQuery({
    queryKey: ['llm-intent-versions', params],
    queryFn: () => getLlmIntentVersions(params),
    ...options,
  });
