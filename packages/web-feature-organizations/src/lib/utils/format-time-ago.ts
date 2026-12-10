import type { useTranslation } from '@skeleton/core-translations';

type TimeAgoIntl = Pick<
  ReturnType<typeof useTranslation>['intl'],
  'formatRelativeTime' | 'formatDate'
>;

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * How long ago a past moment was, in the active locale: "now", "5 minutes ago", "3 hours ago",
 * "yesterday", "4 days ago", then the date itself once it is a week old or more.
 */
export const formatTimeAgo = (
  intl: TimeAgoIntl,
  value: string | Date,
  now: number = Date.now(),
): string => {
  const date = typeof value === 'string' ? new Date(value) : value;
  const elapsed = now - date.getTime();

  if (elapsed < MINUTE) {
    return intl.formatRelativeTime(0, 'second', { numeric: 'auto' });
  }
  if (elapsed < HOUR) {
    return intl.formatRelativeTime(-Math.floor(elapsed / MINUTE), 'minute');
  }
  if (elapsed < DAY) {
    return intl.formatRelativeTime(-Math.floor(elapsed / HOUR), 'hour');
  }
  if (elapsed < 7 * DAY) {
    return intl.formatRelativeTime(-Math.floor(elapsed / DAY), 'day', { numeric: 'auto' });
  }
  return intl.formatDate(date, { day: 'numeric', month: 'short', year: 'numeric' });
};
