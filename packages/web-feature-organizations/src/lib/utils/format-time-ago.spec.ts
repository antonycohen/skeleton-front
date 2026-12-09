import { describe, expect, it } from 'vitest';
import { createIntl } from 'react-intl';
import { formatTimeAgo } from './format-time-ago';

const NOW = Date.parse('2026-10-01T12:00:00Z');
const ago = (ms: number) => new Date(NOW - ms).toISOString();

const en = createIntl({ locale: 'en', timeZone: 'UTC' });
const fr = createIntl({ locale: 'fr', timeZone: 'UTC' });

describe('formatTimeAgo', () => {
  it('says how long ago, in the largest whole unit, up to a week', () => {
    expect(formatTimeAgo(en, ago(20 * 1000), NOW)).toBe('now');
    expect(formatTimeAgo(en, ago(5 * 60 * 1000), NOW)).toBe('5 minutes ago');
    expect(formatTimeAgo(en, ago(3 * 60 * 60 * 1000), NOW)).toBe('3 hours ago');
    expect(formatTimeAgo(en, ago(26 * 60 * 60 * 1000), NOW)).toBe('yesterday');
    expect(formatTimeAgo(en, ago(4 * 24 * 60 * 60 * 1000), NOW)).toBe('4 days ago');
  });

  it('gives the date once the moment is a week old', () => {
    expect(formatTimeAgo(en, ago(10 * 24 * 60 * 60 * 1000), NOW)).toBe('Sep 21, 2026');
  });

  it('follows the active locale', () => {
    expect(formatTimeAgo(fr, ago(5 * 60 * 1000), NOW)).toBe('il y a 5 minutes');
    expect(formatTimeAgo(fr, ago(26 * 60 * 60 * 1000), NOW)).toBe('hier');
  });
});
