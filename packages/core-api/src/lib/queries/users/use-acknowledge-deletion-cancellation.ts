import { useMutation, UseMutationOptions, useQueryClient } from '@tanstack/react-query';
import type { User } from '@skeleton/core-api-models';
import { ApiError, skeletonApi } from '../../api';

export type AcknowledgeDeletionCancellationParams = {
  userId: string;
};

export const acknowledgeDeletionCancellation = async (params: AcknowledgeDeletionCancellationParams): Promise<void> => {
  return await skeletonApi.users.acknowledgeDeletionCancellation(params.userId);
};

/**
 * The app said that a sign-in cancelled the deletion of the account: the API forgets it. Idempotent.
 * The cached user forgets it too (`useGetUserById` keys on `[id, fields]` and never goes stale), so that
 * a later read of the cache does not say it again.
 */
export const useAcknowledgeDeletionCancellation = (
  options?: Omit<UseMutationOptions<void, ApiError, AcknowledgeDeletionCancellationParams>, 'mutationFn'>,
) => {
  const { onSuccess, ...restOptions } = options || {};
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: acknowledgeDeletionCancellation,
    onSuccess: (...args) => {
      queryClient.setQueriesData<User>({ queryKey: [args[1].userId] }, (user) =>
        user?.deletionCancelledAt ? { ...user, deletionCancelledAt: null } : user,
      );
      onSuccess?.(...args);
    },
    ...restOptions,
  });
};
