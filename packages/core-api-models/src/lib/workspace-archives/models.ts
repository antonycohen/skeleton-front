import * as z from 'zod';

// Enums
/** Where an archive (an export of the workspace) or a deletion process stands. */
export const workspaceArchiveStatusEnum = z.enum(['init', 'ongoing', 'finished', 'error', 'expired']);
export type WorkspaceArchiveStatus = z.infer<typeof workspaceArchiveStatusEnum>;

/** The step a process is at: an export archives, packs then uploads; a deletion stops, deletes then completes. */
export const workspaceArchiveStepEnum = z.enum([
  'init',
  'archiving',
  'packaging',
  'uploading',
  'stopping',
  'deleting',
  'completing',
  'finished',
]);
export type WorkspaceArchiveStep = z.infer<typeof workspaceArchiveStepEnum>;

/** One module's part, as a screen shows it. */
export const workspaceArchiveModuleStatusEnum = z.enum(['pending', 'running', 'done', 'error']);
export type WorkspaceArchiveModuleStatus = z.infer<typeof workspaceArchiveModuleStatusEnum>;

/** One module's part in an archive or a deletion. Its error message, attempts and dates are staff's only. */
export const readWorkspaceArchiveModuleSchema = z.object({
  name: z.string().nullable(),
  step: z.string().nullable(),
  status: workspaceArchiveModuleStatusEnum.catch('pending').nullable(),
  itemCount: z.number().nullish(),
  errorCode: z.string().nullish(),
  errorMessage: z.string().nullish(),
  attempts: z.number().nullish(),
  startedAt: z.iso.datetime().nullish(),
  finishedAt: z.iso.datetime().nullish(),
});
export type ReadWorkspaceArchiveModule = z.infer<typeof readWorkspaceArchiveModuleSchema>;

// 1. Reference schemas
export const readWorkspaceArchiveRefSchema = z.object({
  id: z.uuid(),
  status: workspaceArchiveStatusEnum,
});
export type ReadWorkspaceArchiveRef = z.infer<typeof readWorkspaceArchiveRefSchema>;

export const workspaceArchiveRefSchema = z.object({
  id: z.uuid(),
});
export type WorkspaceArchiveRef = z.infer<typeof workspaceArchiveRefSchema>;

// 2. Read schema - an archive of the workspace, for its admins
export const readWorkspaceArchiveSchema = z.object({
  id: z.uuid().nullable(),
  organizationId: z.uuid().nullish(),
  status: workspaceArchiveStatusEnum.nullable(),
  step: workspaceArchiveStepEnum.catch('init').nullable(),
  steps: z.array(readWorkspaceArchiveModuleSchema).nullish(),
  requestedById: z.uuid().nullish(),
  requestedAt: z.iso.datetime().nullish(),
  startedAt: z.iso.datetime().nullish(),
  finishedAt: z.iso.datetime().nullish(),
  /**
   * For an archive still being produced: the latest time the backend can still hold it running (its attempts, their
   * budget, the takeover of a dead instance). Past it, the archive is stuck. Null once it is over.
   */
  runningUntil: z.iso.datetime().nullish(),
  /** Until when the file can be downloaded: it is deleted after. */
  expiresAt: z.iso.datetime().nullish(),
  fileDeletedAt: z.iso.datetime().nullish(),
  fileSize: z.number().nullish(),
  downloadCount: z.number().nullish(),
  lastDownloadedAt: z.iso.datetime().nullish(),
  lastDownloadedById: z.uuid().nullish(),
  /** archiver_failed, archive_too_large, archive_too_slow, interrupted, workspace_deleted... */
  errorCode: z.string().nullish(),
});
export type ReadWorkspaceArchive = z.infer<typeof readWorkspaceArchiveSchema>;

export const readWorkspaceArchiveLogEntrySchema = z.object({
  at: z.iso.datetime().nullable(),
  step: z.string().nullable(),
  message: z.string().nullable(),
});
export type ReadWorkspaceArchiveLogEntry = z.infer<typeof readWorkspaceArchiveLogEntrySchema>;

// 3. Read schema - a workspace's deletion process, for back-office staff (read-only)
export const readWorkspaceDeletionProcessSchema = z.object({
  id: z.uuid().nullable(),
  organizationId: z.uuid().nullable(),
  status: workspaceArchiveStatusEnum.nullable(),
  step: workspaceArchiveStepEnum.catch('init').nullable(),
  steps: z.array(readWorkspaceArchiveModuleSchema).nullish(),
  attempts: z.number().nullish(),
  requestedAt: z.iso.datetime().nullish(),
  startedAt: z.iso.datetime().nullish(),
  heartbeatAt: z.iso.datetime().nullish(),
  finishedAt: z.iso.datetime().nullish(),
  updatedAt: z.iso.datetime().nullish(),
  errorCode: z.string().nullish(),
  errorMessage: z.string().nullish(),
  log: z.array(readWorkspaceArchiveLogEntrySchema).nullish(),
});
export type ReadWorkspaceDeletionProcess = z.infer<typeof readWorkspaceDeletionProcessSchema>;

/**
 * When an archive without a `runningUntil` (a backend or a field list that gives none) is taken for stuck, counted
 * from its start, or else its request: the backend's own longest run (`app.archive.max-duration`, 2 hours), plus a
 * margin for the takeover of a dead instance.
 */
export const WORKSPACE_ARCHIVE_FALLBACK_RUNNING_MS = (2 * 60 + 30) * 60 * 1000;

type RunningFields = Pick<ReadWorkspaceArchive, 'status' | 'runningUntil'> &
  Partial<Pick<ReadWorkspaceArchive, 'startedAt' | 'requestedAt'>>;

/**
 * The latest time an archive being produced can still be running, in ms: the API's `runningUntil`, or else the
 * fallback age from its start or request. Null when it is not running, or when no date at all says when it began.
 */
export const workspaceArchiveRunningLimit = (archive: RunningFields | null | undefined): number | null => {
  if (archive?.status !== 'init' && archive?.status !== 'ongoing') {
    return null;
  }
  if (archive.runningUntil) {
    return new Date(archive.runningUntil).getTime();
  }
  const began = archive.startedAt ?? archive.requestedAt;
  return began ? new Date(began).getTime() + WORKSPACE_ARCHIVE_FALLBACK_RUNNING_MS : null;
};

/**
 * An archive still held running past the latest time it can (`runningUntil`, or the fallback age): something went
 * wrong, and a new request restarts it. One with no date at all is taken for stuck: nothing says it can still be
 * running, and polling it for ever would lock the request.
 */
export const isWorkspaceArchiveStuck = (archive: RunningFields | null | undefined, now: number = Date.now()) => {
  if (archive?.status !== 'init' && archive?.status !== 'ongoing') {
    return false;
  }
  const limit = workspaceArchiveRunningLimit(archive);
  return limit === null || limit <= now;
};

/** An archive still being produced, and not stuck: the screen polls it, and waits before another request. */
export const isWorkspaceArchiveRunning = (archive: RunningFields | null | undefined, now: number = Date.now()) =>
  (archive?.status === 'init' || archive?.status === 'ongoing') && !isWorkspaceArchiveStuck(archive, now);
