import { useMutation, UseMutationOptions, useQueryClient } from '@tanstack/react-query';
import { RateLlmRun, ReadLlmRunRating } from '@skeleton/core-api-models';
import { ApiError, skeletonApi } from '../../api';

export interface RateLlmRunParams {
  id: string;
  data: RateLlmRun;
}

export const rateLlmRun = async (params: RateLlmRunParams): Promise<ReadLlmRunRating> => {
  return await skeletonApi.llmObservability.rateLlmRun(params.id, params.data);
};

/**
 * Creates or replaces the calling operator's rating of a run. The run (its ratings and counts) and
 * the run lists (their 👍/👎 counts) are refreshed.
 */
export const useRateLlmRun = (
  options?: Omit<UseMutationOptions<ReadLlmRunRating, ApiError, RateLlmRunParams>, 'mutationFn'>,
) => {
  const { onSuccess, ...restOptions } = options || {};
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: rateLlmRun,
    onSuccess: (...args) => {
      queryClient.invalidateQueries({ queryKey: ['llm-runs'] });
      queryClient.invalidateQueries({ queryKey: ['llm-run', args[1].id] });
      onSuccess?.(...args);
    },
    ...restOptions,
  });
};
