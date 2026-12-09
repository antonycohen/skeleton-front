import type { useTranslation } from '@skeleton/core-translations';

/**
 * The timeline a person reads about deleting their own account, and how its dates read: the card, the
 * confirmation, what follows it, and the notice after a sign-in that cancelled a deletion. The words are
 * translation keys (`account.deleteAccount.*`); this module keeps what they are built from, so that it stays
 * reviewable and tested.
 *
 * The timeline is the server's: confirming signs the person out everywhere at once; the account is deleted
 * `ACCOUNT_DELETION_DELAY_DAYS` later; signing in again before that cancels it; at that date the personal
 * data is erased for good. What they wrote in a workspace stays with the workspace.
 */

/** The server's delay (`app.user.deletion-delay-minutes`, 14 days), which no endpoint exposes. */
export const ACCOUNT_DELETION_DELAY_DAYS = 14;

/** The word typed to confirm: a fixed token, not translated. */
export const ACCOUNT_DELETION_CONFIRMATION_WORD = 'DELETE';

type DateIntl = Pick<ReturnType<typeof useTranslation>['intl'], 'formatDate' | 'formatTime'>;

/** A date as the copy says it, in the active locale: "December 10, 2026", "10 décembre 2026". */
export const formatDeletionDay = (intl: DateIntl, date: Date | string): string =>
  intl.formatDate(new Date(date), { year: 'numeric', month: 'long', day: 'numeric' });

/** A time as the copy says it, in the person's time zone, on 24 hours: "14:05". */
export const formatDeletionTime = (intl: DateIntl, date: Date | string): string =>
  intl.formatTime(new Date(date), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** When a deletion confirmed at `now` happens: the confirmation's estimate, the server answers the exact date. */
export const expectedDeletionDate = (now: Date = new Date()): Date =>
  new Date(now.getTime() + ACCOUNT_DELETION_DELAY_DAYS * 24 * 60 * 60 * 1000);
