import { useMutation, UseMutationOptions, useQueryClient } from '@tanstack/react-query';
import { ApiError, skeletonApi } from '../../api';
import { workspaceArchivesQueryKey } from './workspace-archives-query-key';

export type DownloadWorkspaceArchiveParams = {
  organizationId: string;
  archiveId: string;
};

export const downloadWorkspaceArchive = async (params: DownloadWorkspaceArchiveParams): Promise<Blob> =>
  skeletonApi.workspaceArchives.downloadArchive(params.organizationId, params.archiveId);

/**
 * Downloads an archive's zip (the caller saves it). The list is read again whatever the outcome: a download is
 * counted, and a 410 means the archive expired meanwhile.
 */
export const useDownloadWorkspaceArchive = (
  options?: Omit<UseMutationOptions<Blob, ApiError, DownloadWorkspaceArchiveParams>, 'mutationFn'>,
) => {
  const { onSettled, ...restOptions } = options || {};
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: downloadWorkspaceArchive,
    onSettled: (...args) => {
      const [, , params] = args;
      queryClient.invalidateQueries({ queryKey: workspaceArchivesQueryKey(params.organizationId) });
      onSettled?.(...args);
    },
    ...restOptions,
  });
};
