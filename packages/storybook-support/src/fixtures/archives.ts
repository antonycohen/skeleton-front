import {
  readWorkspaceArchiveModuleSchema,
  readWorkspaceArchiveSchema,
  readWorkspaceDeletionProcessSchema,
  type ReadWorkspaceArchive,
  type ReadWorkspaceArchiveModule,
  type ReadWorkspaceDeletionProcess,
} from '@skeleton/core-api-models';
import { daysAgo, make, uuid } from './make';
import { USER_ID, WORKSPACE_ID } from './session';

const id = (n: number) => uuid(n, '5a000000');

/**
 * Relative to the real clock, not the stories' fixed "today": the card compares an archive's expiry and its
 * running limit with the browser's clock, so a fixed date would read as expired or stuck.
 */
const fromRealNow = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

/** The modules of an archive or a deletion, by name, in the backend's order (story names: the backend decides). */
const MODULE_NAMES = ['workspace', 'billing', 'members', 'service_accounts', 'sso', 'jobs', 'media', 'ai'];

const modules = (
  status: (index: number) => ReadWorkspaceArchiveModule['status'],
  step: (status: ReadWorkspaceArchiveModule['status']) => string,
): ReadWorkspaceArchiveModule[] =>
  MODULE_NAMES.map((name, index) => {
    const moduleStatus = status(index);
    return make(readWorkspaceArchiveModuleSchema, { name, status: moduleStatus, step: step(moduleStatus) });
  });

const exportStep = (status: ReadWorkspaceArchiveModule['status']) =>
  ({ pending: 'init', running: 'archiving', done: 'archiving_done', error: 'archiving_error' })[status ?? 'pending'];

const base: ReadWorkspaceArchive = make(readWorkspaceArchiveSchema, {
  organizationId: WORKSPACE_ID,
  requestedById: USER_ID,
  downloadCount: 0,
});

/** A workspace's archives as staff see them (back office, the workspace's Archive card). */
export const workspaceArchives = {
  ready: {
    ...base,
    id: id(1),
    status: 'finished',
    step: 'finished',
    steps: modules(() => 'done', exportStep),
    requestedAt: daysAgo(1),
    startedAt: daysAgo(1),
    finishedAt: daysAgo(1),
    expiresAt: fromRealNow(6),
    fileSize: 48_734_208,
  },
  running: {
    ...base,
    id: id(2),
    status: 'ongoing',
    step: 'archiving',
    steps: modules((index) => (index < 4 ? 'done' : index === 4 ? 'running' : 'pending'), exportStep),
    requestedAt: daysAgo(0),
    startedAt: daysAgo(0),
    runningUntil: fromRealNow(1),
  },
  /** Still running past the latest time the backend can hold it running. */
  stuck: {
    ...base,
    id: id(5),
    status: 'ongoing',
    step: 'archiving',
    steps: modules((index) => (index < 3 ? 'done' : index === 3 ? 'running' : 'pending'), exportStep),
    requestedAt: daysAgo(2),
    startedAt: daysAgo(2),
    runningUntil: fromRealNow(-1),
  },
  failed: {
    ...base,
    id: id(3),
    status: 'error',
    step: 'archiving',
    steps: modules((index) => (index === 6 ? 'error' : 'done'), exportStep),
    requestedAt: daysAgo(3),
    startedAt: daysAgo(3),
    finishedAt: daysAgo(3),
    errorCode: 'archiver_failed',
  },
  expired: {
    ...base,
    id: id(4),
    status: 'expired',
    step: 'finished',
    requestedAt: daysAgo(12),
    finishedAt: daysAgo(12),
    expiresAt: daysAgo(5),
    fileDeletedAt: daysAgo(5),
    downloadCount: 2,
    lastDownloadedAt: daysAgo(11),
  },
} satisfies Record<string, ReadWorkspaceArchive>;

const deletionStep = (status: ReadWorkspaceArchiveModule['status']) =>
  ({ pending: 'init', running: 'deleting', done: 'deleting_done', error: 'deleting_error' })[status ?? 'pending'];

const deletionBase: ReadWorkspaceDeletionProcess = make(readWorkspaceDeletionProcessSchema, {
  id: id(50),
  requestedAt: daysAgo(0),
  startedAt: daysAgo(0),
  attempts: 1,
});

/** A workspace's deletion process as support sees it (back office, read-only). */
export const workspaceDeletionProcesses = {
  running: {
    ...deletionBase,
    status: 'ongoing',
    step: 'deleting',
    heartbeatAt: daysAgo(0),
    steps: modules((index) => (index < 5 ? 'done' : index === 5 ? 'running' : 'pending'), deletionStep).map(
      (module, index) => ({ ...module, itemCount: index < 5 ? 120 * (index + 1) : null }),
    ),
    log: [
      { at: daysAgo(0), step: 'stopping', message: 'Processing stopped' },
      { at: daysAgo(0), step: 'deleting', message: 'Deleting the data' },
    ],
  },
  failed: {
    ...deletionBase,
    status: 'error',
    step: 'deleting',
    attempts: 3,
    // As the backend writes a failed deletion: the code of a module that failed, the modules named, and per module
    // the exception's class only (never its message, which could quote data)
    errorCode: 'archiver_failed',
    errorMessage: 'Failed: media',
    steps: modules((index) => (index === 6 ? 'error' : index < 6 ? 'done' : 'pending'), deletionStep).map(
      (module) =>
        module.status === 'error' ? { ...module, errorCode: 'IllegalStateException', errorMessage: null, attempts: 3 } : module,
    ),
    log: [
      { at: daysAgo(2), step: 'stopping', message: 'Processing stopped' },
      { at: daysAgo(2), step: 'deleting', message: 'media failed: IllegalStateException' },
      { at: daysAgo(1), step: 'deleting', message: 'media failed: IllegalStateException' },
    ],
  },
  finished: {
    ...deletionBase,
    status: 'finished',
    step: 'finished',
    requestedAt: daysAgo(5),
    startedAt: daysAgo(5),
    finishedAt: daysAgo(5),
    steps: modules(() => 'done', deletionStep).map((module, index) => ({ ...module, itemCount: 40 * (index + 1) })),
    log: [
      { at: daysAgo(5), step: 'stopping', message: 'Processing stopped' },
      { at: daysAgo(5), step: 'deleting', message: 'Data deleted' },
      { at: daysAgo(5), step: 'finished', message: 'Workspace purged' },
    ],
  },
} satisfies Record<string, ReadWorkspaceDeletionProcess>;
