/**
 * The back office's formats, in one place. Only the back office uses them: the customer app keeps
 * its own. Each takes the viewer's locale (`intl.locale` from `useTranslation()`), English when none
 * is given:
 *
 * - dates: `Nov 27, 2026` / `27 nov. 2026`, with the time (24 h, the viewer's time zone);
 * - recent events: "5 minutes ago" … "6 days ago", then the date;
 * - numbers: thousands grouped, percentages;
 * - nothing to show: "—".
 */

/** What a cell shows when there is no value. */
export const BO_EMPTY = '—';

export type BoFormatOptions = {
  /** A BCP 47 locale (`en`, `fr`): the viewer's. English by default. */
  locale?: string;
  /** What to show for no value (or one no date or number can be read from). */
  empty?: string;
};

type DateInput = Date | string | number | null | undefined;

const DEFAULT_LOCALE = 'en';
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

/** A Date, or null for nothing or for a value no date can be read from. */
function toDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

const dateFormat = (locale: string) =>
  new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' });

const dateTimeFormat = (locale: string) =>
  new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

/** `Nov 27, 2026` (`27 nov. 2026` in French). */
export function formatDate(value: DateInput, { locale = DEFAULT_LOCALE, empty = BO_EMPTY }: BoFormatOptions = {}): string {
  const date = toDate(value);
  return date ? dateFormat(locale).format(date) : empty;
}

/** `Nov 27, 2026, 14:05`. */
export function formatDateTime(
  value: DateInput,
  { locale = DEFAULT_LOCALE, empty = BO_EMPTY }: BoFormatOptions = {},
): string {
  const date = toDate(value);
  return date ? dateTimeFormat(locale).format(date) : empty;
}

/** How far the browser's clock may be behind the server's: a time that much ahead is "now". */
const CLOCK_SKEW_MS = 5 * MINUTE_MS;

/**
 * When something happened, for "last edited / published / seen": relative for the past week
 * ("3 hours ago", "yesterday"), the date beyond it, and the date for the future too (but for a few
 * minutes ahead, which is a clock behind the server's: "now").
 */
export function formatWhen(
  value: DateInput,
  { locale = DEFAULT_LOCALE, empty = BO_EMPTY, now = new Date() }: BoFormatOptions & { now?: Date } = {},
): string {
  const date = toDate(value);
  if (!date) return empty;
  const age = now.getTime() - date.getTime();
  if (age < 0 && age >= -CLOCK_SKEW_MS) return relative(locale, 0, 'second');
  if (age < 0 || age >= WEEK_MS) return dateFormat(locale).format(date);
  if (age < MINUTE_MS) return relative(locale, 0, 'second');
  if (age < HOUR_MS) return relative(locale, -Math.floor(age / MINUTE_MS), 'minute');
  if (age < DAY_MS) return relative(locale, -Math.floor(age / HOUR_MS), 'hour');
  return relative(locale, -Math.floor(age / DAY_MS), 'day');
}

const relative = (locale: string, amount: number, unit: Intl.RelativeTimeFormatUnit) =>
  new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(amount, unit);

/** `2026-11-27`: the UTC day, as the API's day buckets. */
const utcDayKey = (date: Date) => date.toISOString().slice(0, 10);

/**
 * Whether a chart point's day (the API's UTC day buckets: `2026-11-27…` or a Date) is still to come, in
 * UTC too: west of it, the viewer's own day would drop the current bucket every evening. A statistics
 * window ending at the start of tomorrow has a last bucket with nothing in it yet: the back office's
 * charts leave it out.
 */
export function isFutureDay(day: Date | string | null | undefined, now: Date = new Date()): boolean {
  if (!day) return false;
  const key = typeof day === 'string' ? day.slice(0, 10) : utcDayKey(day);
  return key > utcDayKey(now);
}

/** The first 8 characters of an id (a UUID): enough to tell two apart on screen. */
export const shortId = (id: string) => id.slice(0, 8);

const isMissing = (value: number | null | undefined): value is null | undefined =>
  value === null || value === undefined || Number.isNaN(value);

/** `1,234.5`: a number as it is (3 decimals at most), thousands grouped. Counts take `formatCount`. */
export function formatNumber(
  value: number | null | undefined,
  { locale = DEFAULT_LOCALE, empty = BO_EMPTY }: BoFormatOptions = {},
): string {
  return isMissing(value) ? empty : new Intl.NumberFormat(locale).format(value);
}

/** `1,234` (rounded to a whole number). */
export function formatCount(
  value: number | null | undefined,
  { locale = DEFAULT_LOCALE, empty = BO_EMPTY }: BoFormatOptions = {},
): string {
  return isMissing(value) ? empty : new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value);
}

/** A share given as a ratio (0.423 → `42%`, or `42.3%` with `digits` = 1). */
export function formatPercent(
  ratio: number | null | undefined,
  { locale = DEFAULT_LOCALE, empty = BO_EMPTY, digits = 0 }: BoFormatOptions & { digits?: number } = {},
): string {
  if (isMissing(ratio)) return empty;
  return new Intl.NumberFormat(locale, {
    style: 'percent',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(ratio);
}
