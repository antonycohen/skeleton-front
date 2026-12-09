import type { useTranslation } from '@skeleton/core-translations';

type DateIntl = Pick<ReturnType<typeof useTranslation>['intl'], 'formatDate'>;

/**
 * How the workspace page's Terms, Archive and Deletion cards print a date and time, the same in all three and in
 * the active locale: month name, day, year, then the time on 24 hours. A missing date reads as a dash.
 */
export const formatDateTime = (intl: DateIntl, value: string | null | undefined) =>
  value
    ? intl.formatDate(new Date(value), {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      })
    : '—';
