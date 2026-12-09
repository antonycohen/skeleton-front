import { useQuery, UseQueryOptions } from '@tanstack/react-query';
import { isWorkspaceArchiveRunning, ReadWorkspaceArchive } from '@skeleton/core-api-models';
import { ApiError, skeletonApi } from '../../api';
import { ApiCollectionResponse } from '../../types';
import { isWorkspaceArchiveAnswer } from './is-answer';
import { workspaceArchivesQueryKey } from './workspace-archives-query-key';

/** How often a running archive is read again. */
export const WORKSPACE_ARCHIVE_POLL_MS = 3000;
/** How often it is after a read that failed: a blip heals on its own, without asking every few seconds. */
export const WORKSPACE_ARCHIVE_FAILED_POLL_MS = 30_000;

/**
 * How often the list is read again; false: not any more. A read that failed keeps the last list: while that list
 * holds an archive being prepared the reads go on, slowly, so that one failed read does not leave "Being prepared"
 * on screen for good. A refusal (403, 404) is an answer and stops them.
 */
export const workspaceArchivesPollMs = (running: boolean, failure: unknown): number | false => {
  if (!running || isWorkspaceArchiveAnswer(failure)) {
    return false;
  }
  return failure ? WORKSPACE_ARCHIVE_FAILED_POLL_MS : WORKSPACE_ARCHIVE_POLL_MS;
};

export const getWorkspaceArchives = async (organizationId: string): Promise<ApiCollectionResponse<ReadWorkspaceArchive>> =>
  skeletonApi.workspaceArchives.listArchives(organizationId);


/**
 * The workspace's latest archives, newest first. Read again every few seconds while one is being produced (until
 * the latest time the backend can hold it running: past it, it is stuck and the polling stops), and after half a
 * minute otherwise (unlike the apps' never-stale default): an archive expires on its own.
 */
export const useGetWorkspaceArchives = (
  organizationId: string | null | undefined,
  options?: Omit<UseQueryOptions<ApiCollectionResponse<ReadWorkspaceArchive>, ApiError>, 'queryKey' | 'queryFn'>,
) =>
  useQuery({
    queryKey: workspaceArchivesQueryKey(organizationId ?? ''),
    queryFn: () => getWorkspaceArchives(organizationId as string),
    enabled: !!organizationId,
    staleTime: 30_000,
    retry: (failureCount, error) => !isWorkspaceArchiveAnswer(error) && failureCount < 3,
    refetchInterval: (query) =>
      workspaceArchivesPollMs(
        !!query.state.data?.data.some((archive) => isWorkspaceArchiveRunning(archive)),
        query.state.status === 'error' ? query.state.error : null,
      ),
    ...options,
  });
