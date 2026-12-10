import {
  useMutation,
  UseMutationOptions,
  useQueryClient,
} from '@tanstack/react-query';
import type { UserDeletionSchedule } from '@skeleton/core-api-models';
import { ApiError, skeletonApi } from '../../api';

export type DeleteUserParams = {
  userId: string;
};

/** Schedules the deletion; the account is signed out everywhere at once. Answers the date. */
export const deleteUser = async (params: DeleteUserParams): Promise<UserDeletionSchedule> => {
  return await skeletonApi.users.deleteUser(params.userId);
};

export const useDeleteUser = (
  options?: Omit<
    UseMutationOptions<UserDeletionSchedule, ApiError, DeleteUserParams>,
    'mutationFn'
  >,
) => {
  const { onSuccess, ...restOptions } = options || {};

  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteUser,
    onSuccess: (...args) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.removeQueries({
        queryKey: ['user', args[1].userId],
      });
      onSuccess?.(...args);
    },
    ...restOptions,
  });
};
