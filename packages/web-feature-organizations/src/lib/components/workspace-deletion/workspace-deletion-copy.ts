import type { useTranslation } from '@skeleton/core-translations';

/**
 * What the app says about a workspace's deletion, built from one place: what happens, when, what is kept. The
 * sentences are translation keys (`userWorkspaces.delete.*`, and the dashboard's `dashboard.deletionAlert.*`); every
 * one describes what the backend does: change them together.
 */

/**
 * The days between the request and the deletion (the backend's `app.organization.deletion-delay-minutes`). Typed
 * here, as text only, because the API gives no date before the request: no date is computed from the browser's
 * clock, and once scheduled the workspace's `deleteAt` is shown.
 */
export const WORKSPACE_DELETION_DELAY_DAYS = 14;

/** The word typed to confirm: a fixed token, not translated. */
export const WORKSPACE_DELETION_CONFIRMATION_WORD = 'DELETE';

type DateIntl = Pick<ReturnType<typeof useTranslation>['intl'], 'formatDate'>;

/** A deletion date as the copy says it, in the active locale: "December 10, 2026", "10 décembre 2026". */
export const formatDeletionDay = (intl: DateIntl, date: Date | string) =>
  intl.formatDate(new Date(date), { year: 'numeric', month: 'long', day: 'numeric' });
