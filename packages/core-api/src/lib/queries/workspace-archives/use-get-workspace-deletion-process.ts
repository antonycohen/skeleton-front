import { useQuery, UseQueryOptions } from '@tanstack/react-query';
import { ReadWorkspaceDeletionProcess } from '@skeleton/core-api-models';
import { ApiError, skeletonApi } from '../../api';
import { isWorkspaceArchiveAnswer } from './is-answer';
import { workspaceDeletionProcessQueryKey } from './workspace-archives-query-key';

export const getWorkspaceDeletionProcess = async (organizationId: string): Promise<ReadWorkspaceDeletionProcess> =>
  skeletonApi.workspaceArchives.getDeletionProcess(organizationId);


/** How often a running deletion process is read again. */
const RUNNING_POLL_MS = 5000;
/** How often a failed one is: the backend retries it on its own, with a growing delay. */
const FAILED_POLL_MS = 60_000;

/**
 * Back office: the workspace's deletion process, read-only. Read again every few seconds while it runs, so that
 * support sees a purge move or stop, every minute while it is failed (the backend retries it), and no more once it
 * is finished.
 */
export const useGetWorkspaceDeletionProcess = (
  organizationId: string | null | undefined,
  options?: Omit<UseQueryOptions<ReadWorkspaceDeletionProcess, ApiError>, 'queryKey' | 'queryFn'>,
) =>
  useQuery({
    queryKey: workspaceDeletionProcessQueryKey(organizationId ?? ''),
    queryFn: () => getWorkspaceDeletionProcess(organizationId as string),
    enabled: !!organizationId,
    staleTime: 30_000,
    retry: (failureCount, error) => !isWorkspaceArchiveAnswer(error) && failureCount < 3,
    refetchInterval: (query) =>
      query.state.status === 'error'
        ? deletionProcessPollAfterFailureMs(query.state.data?.status, query.state.error)
        : deletionProcessPollMs(query.state.data?.status),
    ...options,
  });

/**
 * After a read that failed, the last known process is kept: one that was being followed still is, slowly, so that
 * one failed read does not freeze the card. A refusal (403, 404) is an answer and stops the reads.
 */
export const deletionProcessPollAfterFailureMs = (status: string | null | undefined, failure: unknown): number | false =>
  !isWorkspaceArchiveAnswer(failure) && deletionProcessPollMs(status) !== false ? FAILED_POLL_MS : false;

/** How often a deletion process in this state is read again; false: not any more. */
export const deletionProcessPollMs = (status: string | null | undefined): number | false => {
  switch (status) {
    case 'init':
    case 'ongoing':
      return RUNNING_POLL_MS;
    case 'error':
      return FAILED_POLL_MS;
    default:
      return false;
  }
};
