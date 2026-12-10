import { ReadLlmRun } from '@skeleton/core-api-models';
import { useQuery, UseQueryOptions } from '@tanstack/react-query';
import { GetQueryByIdParams } from '../../types';
import { ApiError, skeletonApi } from '../../api';

export const getLlmRunById = async (params: GetQueryByIdParams<ReadLlmRun>): Promise<ReadLlmRun> => {
  return await skeletonApi.llmObservability.getLlmRun(params);
};

export const useGetLlmRunById = (
  params: GetQueryByIdParams<ReadLlmRun>,
  options?: Omit<UseQueryOptions<ReadLlmRun, ApiError>, 'queryKey'>,
) =>
  useQuery({
    queryKey: ['llm-run', params.id, params.fields],
    queryFn: () => getLlmRunById(params),
    ...options,
  });
