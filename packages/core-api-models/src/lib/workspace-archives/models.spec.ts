import { describe, expect, it } from 'vitest';
import { isWorkspaceArchiveRunning, isWorkspaceArchiveStuck, WORKSPACE_ARCHIVE_FALLBACK_RUNNING_MS } from './models';

const NOW = Date.parse('2026-11-27T10:00:00Z');

describe('a workspace archive running', () => {
  it('runs until the latest time the backend can hold it running, then is stuck', () => {
    const before = { status: 'ongoing' as const, runningUntil: '2026-11-27T11:00:00Z' };
    const past = { status: 'init' as const, runningUntil: '2026-11-27T09:00:00Z' };

    expect(isWorkspaceArchiveRunning(before, NOW)).toBe(true);
    expect(isWorkspaceArchiveStuck(before, NOW)).toBe(false);
    expect(isWorkspaceArchiveRunning(past, NOW)).toBe(false);
    expect(isWorkspaceArchiveStuck(past, NOW)).toBe(true);
  });

  it('is never stuck once over', () => {
    expect(isWorkspaceArchiveStuck({ status: 'finished', runningUntil: '2026-11-27T09:00:00Z' }, NOW)).toBe(false);
    expect(isWorkspaceArchiveStuck({ status: 'error', runningUntil: null }, NOW)).toBe(false);
    expect(isWorkspaceArchiveRunning(null, NOW)).toBe(false);
  });

  it('without a runningUntil, is stuck after the fallback age from its start, or else its request', () => {
    const startedJustNow = { status: 'ongoing' as const, runningUntil: null, startedAt: '2026-11-27T09:59:00Z' };
    expect(isWorkspaceArchiveRunning(startedJustNow, NOW)).toBe(true);
    expect(isWorkspaceArchiveStuck(startedJustNow, NOW + WORKSPACE_ARCHIVE_FALLBACK_RUNNING_MS)).toBe(true);

    const requestedLongAgo = { status: 'init' as const, runningUntil: null, requestedAt: '2026-11-27T06:00:00Z' };
    expect(isWorkspaceArchiveStuck(requestedLongAgo, NOW)).toBe(true);
    expect(isWorkspaceArchiveRunning(requestedLongAgo, NOW)).toBe(false);

    // Nothing says when it began: stuck, never polled for ever
    expect(isWorkspaceArchiveStuck({ status: 'ongoing', runningUntil: null }, NOW)).toBe(true);
  });
});
