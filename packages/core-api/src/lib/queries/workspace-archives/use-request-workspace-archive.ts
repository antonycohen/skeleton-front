import { useMutation, UseMutationOptions, useQueryClient } from '@tanstack/react-query';
import { ReadWorkspaceArchive } from '@skeleton/core-api-models';
import { ApiError, skeletonApi } from '../../api';
import { workspaceArchivesQueryKey } from './workspace-archives-query-key';

export type RequestWorkspaceArchiveParams = {
  organizationId: string;
};

export const requestWorkspaceArchive = async (params: RequestWorkspaceArchiveParams): Promise<ReadWorkspaceArchive> =>
  skeletonApi.workspaceArchives.requestArchive(params.organizationId);

/** Asks for an archive of the workspace (or gets the one being produced); the list is read again, and polls. */
export const useRequestWorkspaceArchive = (
  options?: Omit<UseMutationOptions<ReadWorkspaceArchive, ApiError, RequestWorkspaceArchiveParams>, 'mutationFn'>,
) => {
  const { onSuccess, ...restOptions } = options || {};
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: requestWorkspaceArchive,
    onSuccess: async (...args) => {
      const [, params] = args;
      await queryClient.invalidateQueries({ queryKey: workspaceArchivesQueryKey(params.organizationId) });
      onSuccess?.(...args);
    },
    ...restOptions,
  });
};
