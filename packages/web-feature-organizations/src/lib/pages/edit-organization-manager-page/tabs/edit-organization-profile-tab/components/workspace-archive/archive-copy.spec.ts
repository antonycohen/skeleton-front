import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { createIntl } from 'react-intl';
import type { ReadWorkspaceArchive } from '@skeleton/core-api-models';
import { useTranslation } from '@skeleton/core-translations';
import { archiveDisplayState, archiveFileName, archiveErrorText, archiveProgress, formatArchiveSize } from './archive-copy';

// Without a translation provider: the English catalog
const translate = () => renderHook(() => useTranslation()).result.current.t;

const archive = (overrides: Partial<ReadWorkspaceArchive>) => ({ id: null, status: null, step: null, ...overrides }) as ReadWorkspaceArchive;

describe('archiveDisplayState', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-27T10:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('is running until finished or failed', () => {
    const ahead = '2026-11-27T12:00:00Z';
    expect(archiveDisplayState(archive({ status: 'init', runningUntil: ahead }))).toBe('running');
    expect(archiveDisplayState(archive({ status: 'ongoing', runningUntil: ahead }))).toBe('running');
    expect(archiveDisplayState(archive({ status: 'error' }))).toBe('failed');
  });

  it('is ready until it expires, by status or by date (the sweep runs hourly)', () => {
    expect(archiveDisplayState(archive({ status: 'finished', expiresAt: '2026-12-01T10:00:00Z' }))).toBe('ready');
    expect(archiveDisplayState(archive({ status: 'finished', expiresAt: '2026-11-27T09:00:00Z' }))).toBe('expired');
    expect(archiveDisplayState(archive({ status: 'expired' }))).toBe('expired');
  });
});

describe('archiveProgress', () => {
  it('counts the parts done', () => {
    const steps = [{ status: 'done' }, { status: 'done' }, { status: 'running' }, { status: 'pending' }].map(
      (step) => ({ name: 'x', step: null, ...step }) as never,
    );
    expect(archiveProgress(steps)).toEqual({ done: 2, total: 4, percent: 50 });
    expect(archiveProgress(null)).toEqual({ done: 0, total: 0, percent: 0 });
  });
});

describe('archiveErrorText', () => {
  it('says what to do, never the raw code', () => {
    const t = translate();
    expect(archiveErrorText(t, 'archive_too_large')).toMatch(/raise the limit/i);
    expect(archiveErrorText(t, 'archiver_failed')).toMatch(/request a new archive/i);
    expect(archiveErrorText(t, null)).not.toMatch(/_/);
  });
});

describe('formatArchiveSize', () => {
  it('reads in KB under a megabyte, MB above, as the active language writes them', () => {
    const english = createIntl({ locale: 'en' });
    expect(formatArchiveSize(english, 200)).toBe('1 kB');
    expect(formatArchiveSize(english, 48_734_208)).toBe('46.5 MB');
    expect(formatArchiveSize(english, null)).toBe('');
    expect(formatArchiveSize(createIntl({ locale: 'fr' }), 48_734_208)).toMatch(/^46,5\sMo$/);
  });
});

describe('archiveDisplayState of an archive running too long', () => {
  it('is stuck once past the latest time the backend can hold it running', () => {
    const now = Date.now();
    expect(
      archiveDisplayState(archive({ status: 'ongoing', runningUntil: new Date(now - 1000).toISOString() })),
    ).toBe('stuck');
    expect(
      archiveDisplayState(archive({ status: 'init', runningUntil: new Date(now + 60_000).toISOString() })),
    ).toBe('running');
    // No runningUntil: the fallback age from its start, then stuck; with no date at all, stuck
    expect(archiveDisplayState(archive({ status: 'ongoing', runningUntil: null, startedAt: new Date(now - 60_000).toISOString() })))
      .toBe('running');
    expect(archiveDisplayState(archive({ status: 'ongoing', runningUntil: null, startedAt: new Date(now - 3 * 3600_000).toISOString() })))
      .toBe('stuck');
    expect(archiveDisplayState(archive({ status: 'ongoing', runningUntil: null }))).toBe('stuck');
  });
});

describe('archiveDisplayState of an unknown status', () => {
  it('is unknown, never running, for a status the screen does not know or none', () => {
    expect(archiveDisplayState(archive({ status: 'paused' as never }))).toBe('unknown');
    expect(archiveDisplayState(archive({ status: null }))).toBe('unknown');
    expect(archiveDisplayState(archive({ status: 'init', runningUntil: '2099-01-01T00:00:00Z' }))).toBe('running');
  });
});

describe('archiveFileName', () => {
  it('names the workspace and the day, so two customers\' archives are told apart', () => {
    const organizationId = 'b7d1f3c2-0000-4000-8000-000000000001';
    expect(archiveFileName(archive({ finishedAt: '2026-11-27T10:05:00Z' }), organizationId)).toBe(
      `skeleton-workspace-archive-${organizationId}-2026-11-27.zip`,
    );
    expect(archiveFileName(archive({ finishedAt: '2026-11-27T10:05:00Z' }), 'c0ffee00-0000-4000-8000-000000000002')).not.toBe(
      archiveFileName(archive({ finishedAt: '2026-11-27T10:05:00Z' }), organizationId),
    );
  });
});
