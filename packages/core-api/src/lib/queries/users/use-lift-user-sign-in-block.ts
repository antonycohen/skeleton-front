import { useMutation, UseMutationOptions, useQueryClient } from '@tanstack/react-query';
import { ApiError, skeletonApi } from '../../api';

export type LiftUserSignInBlockParams = {
  userId: string;
};

export const liftUserSignInBlock = async (params: LiftUserSignInBlockParams): Promise<void> => {
  return await skeletonApi.users.liftSignInBlock(params.userId);
};

/**
 * Back office only: lifts the account-wide sign-in block a workspace's directory set. Idempotent.
 * Refreshes the user (`useGetUserById` keys on `[id, fields]`) and the user lists.
 */
export const useLiftUserSignInBlock = (
  options?: Omit<UseMutationOptions<void, ApiError, LiftUserSignInBlockParams>, 'mutationFn'>,
) => {
  const { onSuccess, ...restOptions } = options || {};
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: liftUserSignInBlock,
    onSuccess: (...args) => {
      queryClient.invalidateQueries({ queryKey: [args[1].userId] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
      onSuccess?.(...args);
    },
    ...restOptions,
  });
};
