import { describe, expect, it } from 'vitest';
import {
  BO_EMPTY,
  formatCount,
  formatDate,
  formatDateTime,
  formatPercent,
  formatWhen,
  formatNumber,
  isFutureDay,
  shortId,
} from './bo-format';

// Local time, so the expectations hold whatever the test machine's time zone.
const AT = new Date(2026, 10, 27, 14, 5);

describe('formatDate / formatDateTime', () => {
  it('writes the day, the short month and the year, then the 24 h time', () => {
    expect(formatDate(AT)).toBe('Nov 27, 2026');
    expect(formatDateTime(AT)).toBe('Nov 27, 2026, 14:05');
    expect(formatDateTime(new Date(2026, 0, 3, 9, 7))).toBe('Jan 3, 2026, 09:07');
  });

  it("writes them in the viewer's locale", () => {
    expect(formatDate(AT, { locale: 'fr' })).toBe('27 nov. 2026');
    expect(formatDateTime(AT, { locale: 'fr' })).toContain('14:05');
  });

  it('reads the ISO strings and timestamps the API sends', () => {
    expect(formatDate(AT.toISOString())).toBe('Nov 27, 2026');
    expect(formatDate(AT.getTime())).toBe('Nov 27, 2026');
  });

  it('shows the empty marker for nothing and for what is not a date', () => {
    for (const value of [null, undefined, '', 'not a date']) {
      expect(formatDate(value)).toBe(BO_EMPTY);
      expect(formatDateTime(value)).toBe(BO_EMPTY);
    }
    expect(formatDate(null, { empty: 'Never' })).toBe('Never');
  });
});

describe('formatWhen', () => {
  const now = new Date(2026, 10, 27, 14, 5);
  const ago = (ms: number) => new Date(now.getTime() - ms);
  const HOUR = 3_600_000;

  it('is relative within the past week', () => {
    // From the `now` given, whatever the day the test runs.
    expect(formatWhen(ago(5 * 60_000), { now })).toBe('5 minutes ago');
    expect(formatWhen(ago(3 * HOUR), { now })).toBe('3 hours ago');
    expect(formatWhen(ago(30 * HOUR), { now })).toBe('yesterday');
    expect(formatWhen(ago(6 * 24 * HOUR), { now })).toBe('6 days ago');
    expect(formatWhen(ago(3 * HOUR), { now, locale: 'fr' })).toBe('il y a 3 heures');
  });

  it('is the date beyond a week, and for a date in the future', () => {
    expect(formatWhen(ago(8 * 24 * HOUR), { now })).toBe('Nov 19, 2026');
    expect(formatWhen(new Date(2026, 11, 25), { now })).toBe('Dec 25, 2026');
  });

  it('is "now" a few minutes ahead: the browser\'s clock behind the server\'s', () => {
    expect(formatWhen(ago(-3_000), { now })).toBe('now');
    expect(formatWhen(ago(-4 * 60_000), { now })).toBe('now');
    expect(formatWhen(ago(-HOUR), { now })).toBe('Nov 27, 2026');
  });

  it('shows the empty marker for nothing', () => {
    expect(formatWhen(null)).toBe(BO_EMPTY);
  });
});

describe('isFutureDay', () => {
  const now = new Date('2026-11-27T14:05:00Z');
  it('leaves out the days after today, and keeps today and before', () => {
    expect(isFutureDay('2026-11-28T00:00:00Z', now)).toBe(true);
    expect(isFutureDay('2026-11-27', now)).toBe(false);
    expect(isFutureDay('2026-11-01T00:00:00Z', now)).toBe(false);
    expect(isFutureDay(null, now)).toBe(false);
  });

  it('counts the days in UTC, as the API does, whatever the viewer’s time zone', () => {
    // Still 27 Nov at UTC-8, already 28 Nov in UTC: the current bucket stays.
    const evening = new Date('2026-11-27T20:00:00-08:00');
    expect(isFutureDay('2026-11-28T00:00:00Z', evening)).toBe(false);
    expect(isFutureDay(new Date('2026-11-28T00:00:00Z'), evening)).toBe(false);
    expect(isFutureDay('2026-11-29T00:00:00Z', evening)).toBe(true);
  });
});

describe('numbers', () => {
  it('writes a number as it is, thousands grouped, and an id short', () => {
    expect(formatNumber(1234.5)).toBe('1,234.5');
    expect(formatNumber(0.7)).toBe('0.7');
    expect(formatNumber(1234.5, { locale: 'fr' })).toMatch(/^1\s234,5$/u);
    expect(shortId('1aff8101-8725-4dab-b32a-dedf6cf7b75d')).toBe('1aff8101');
  });

  it('groups thousands and rounds counts', () => {
    expect(formatCount(1234.4)).toBe('1,234');
    expect(formatCount(0)).toBe('0');
    expect(formatCount(null)).toBe(BO_EMPTY);
  });

  it('writes ratios as percentages', () => {
    expect(formatPercent(0.423)).toBe('42%');
    expect(formatPercent(0.4237, { digits: 1 })).toBe('42.4%');
    expect(formatPercent(undefined)).toBe(BO_EMPTY);
  });
});
