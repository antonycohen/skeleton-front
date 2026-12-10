import { useMutation, UseMutationOptions, useQueryClient } from '@tanstack/react-query';
import { ApiError, skeletonApi } from '../../api';

export interface DeleteLlmRunRatingParams {
  id: string;
}

export const deleteLlmRunRating = async (params: DeleteLlmRunRatingParams): Promise<void> => {
  return await skeletonApi.llmObservability.deleteLlmRunRating(params.id);
};

/** Removes the calling operator's rating of a run. */
export const useDeleteLlmRunRating = (
  options?: Omit<UseMutationOptions<void, ApiError, DeleteLlmRunRatingParams>, 'mutationFn'>,
) => {
  const { onSuccess, ...restOptions } = options || {};
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteLlmRunRating,
    onSuccess: (...args) => {
      queryClient.invalidateQueries({ queryKey: ['llm-runs'] });
      queryClient.invalidateQueries({ queryKey: ['llm-run', args[1].id] });
      onSuccess?.(...args);
    },
    ...restOptions,
  });
};
