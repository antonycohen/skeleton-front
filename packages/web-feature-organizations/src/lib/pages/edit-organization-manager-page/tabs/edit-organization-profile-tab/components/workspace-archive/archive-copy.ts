import { isWorkspaceArchiveStuck, ReadWorkspaceArchive, ReadWorkspaceArchiveModule } from '@skeleton/core-api-models';
import type { TFunction, useTranslation } from '@skeleton/core-translations';

/**
 * What the back office's Archive card says, and how it reads an archive: staff produce a workspace's archive for a
 * customer who asked support, typically before the workspace is deleted. The app has no screen for it. The words are
 * translation keys (`adminOrganizations.archive.*`).
 */

export type ArchiveDisplayState = 'running' | 'stuck' | 'ready' | 'failed' | 'expired' | 'unknown';

export const archiveDisplayState = (archive: ReadWorkspaceArchive): ArchiveDisplayState => {
  if (isWorkspaceArchiveStuck(archive)) {
    return 'stuck';
  }
  switch (archive.status) {
    case 'finished':
      return archive.expiresAt && new Date(archive.expiresAt).getTime() <= Date.now() ? 'expired' : 'ready';
    case 'error':
      return 'failed';
    case 'expired':
      return 'expired';
    case 'init':
    case 'ongoing':
      return 'running';
    default:
      // A status this screen does not know (or none): shown as received, never as one being prepared
      return 'unknown';
  }
};

export const archiveStateLabel = (t: TFunction, state: ArchiveDisplayState): string => {
  switch (state) {
    case 'running':
      return t('adminOrganizations.archive.state.running');
    case 'stuck':
      return t('adminOrganizations.archive.state.stuck');
    case 'ready':
      return t('adminOrganizations.archive.state.ready');
    case 'failed':
      return t('adminOrganizations.archive.state.failed');
    case 'expired':
      return t('adminOrganizations.archive.state.expired');
    default:
      return t('adminOrganizations.archive.state.unknown');
  }
};

/** Deleted, or its deletion date has passed (the hourly task then marks it deleted): no archive can be produced. */
export const isTooLateToArchive = (status: string | null | undefined, deleteAt: string | null | undefined) =>
  status === 'deleted' || (!!deleteAt && new Date(deleteAt).getTime() <= Date.now());

export const archiveStepLabel = (t: TFunction, step: string | null | undefined): string => {
  switch (step ?? 'init') {
    case 'init':
      return t('adminOrganizations.archive.step.init');
    case 'archiving':
      return t('adminOrganizations.archive.step.archiving');
    case 'packaging':
      return t('adminOrganizations.archive.step.packaging');
    case 'uploading':
      return t('adminOrganizations.archive.step.uploading');
    case 'finished':
      return t('adminOrganizations.archive.step.finished');
    default:
      return t('adminOrganizations.archive.step.other');
  }
};

/** Why an archive failed, as its admin can act on it. */
export const archiveErrorText = (t: TFunction, errorCode: string | null | undefined): string => {
  switch (errorCode) {
    case 'archive_too_large':
      return t('adminOrganizations.archive.error.tooLarge');
    case 'archive_too_slow':
      return t('adminOrganizations.archive.error.tooSlow');
    case 'interrupted':
      return t('adminOrganizations.archive.error.interrupted');
    case 'archive_storage_unavailable':
      return t('adminOrganizations.archive.unavailable');
    case 'workspace_deleted':
      return t('adminOrganizations.archive.error.workspaceDeleted');
    default:
      return t('adminOrganizations.archive.error.other');
  }
};

/** "7 of 22 parts collected", from the modules' steps. */
export const archiveProgress = (steps: ReadWorkspaceArchiveModule[] | null | undefined) => {
  const modules = steps ?? [];
  const done = modules.filter((module) => module.status === 'done').length;
  return { done, total: modules.length, percent: modules.length ? Math.round((done * 100) / modules.length) : 0 };
};

/** The same format as the Deletion card next to it. */
export { formatDateTime as formatArchiveDate } from '../format-date-time';

type NumberIntl = Pick<ReturnType<typeof useTranslation>['intl'], 'formatNumber'>;

/** In kilobytes under a megabyte, in megabytes above, as the active locale writes them: "46.5 MB", "46,5 Mo". */
export const formatArchiveSize = (intl: NumberIntl, bytes: number | null | undefined) => {
  if (bytes == null) {
    return '';
  }
  if (bytes < 1024 * 1024) {
    return intl.formatNumber(Math.max(1, Math.round(bytes / 1024)), { style: 'unit', unit: 'kilobyte' });
  }
  return intl.formatNumber(bytes / (1024 * 1024), {
    style: 'unit',
    unit: 'megabyte',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
};

/**
 * The saved file's name: the workspace's id and the day it was produced, as the API's `Content-Disposition` names it.
 * Support downloads archives of several customers: files told apart by their name are never sent to the wrong one.
 */
export const archiveFileName = (archive: ReadWorkspaceArchive, organizationId: string) =>
  `skeleton-workspace-archive-${organizationId}-${(archive.finishedAt ?? new Date().toISOString()).slice(0, 10)}.zip`;
