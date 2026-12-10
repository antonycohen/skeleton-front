import { describe, expect, it, vi } from 'vitest';

vi.mock('../../api', () => ({
  ApiError: class {
    constructor(public httpCode: number) {}
  },
  skeletonApi: {},
}));

const { ApiError } = (await import('../../api')) as unknown as { ApiError: new (httpCode: number) => unknown };
const { deletionProcessPollMs, deletionProcessPollAfterFailureMs } = await import('./use-get-workspace-deletion-process');
const { workspaceArchivesPollMs } = await import('./use-get-workspace-archives');

describe('deletionProcessPollMs', () => {
  it('reads a running process often, a failed one (retried by the backend) slowly, and stops once it is over', () => {
    expect(deletionProcessPollMs('init')).toBe(5000);
    expect(deletionProcessPollMs('ongoing')).toBe(5000);
    expect(deletionProcessPollMs('error')).toBe(60_000);
    expect(deletionProcessPollMs('finished')).toBe(false);
    expect(deletionProcessPollMs('expired')).toBe(false);
    expect(deletionProcessPollMs(undefined)).toBe(false);
  });
});

describe('deletionProcessPollAfterFailureMs', () => {
  it('keeps reading, slowly, a process that was being followed when one read fails', () => {
    expect(deletionProcessPollAfterFailureMs('ongoing', new ApiError(502))).toBe(60_000);
    expect(deletionProcessPollAfterFailureMs('error', new Error('network'))).toBe(60_000);
  });

  it('stops on a refusal, and for a process that was over or never read', () => {
    expect(deletionProcessPollAfterFailureMs('ongoing', new ApiError(403))).toBe(false);
    expect(deletionProcessPollAfterFailureMs('ongoing', new ApiError(404))).toBe(false);
    expect(deletionProcessPollAfterFailureMs('finished', new ApiError(502))).toBe(false);
    expect(deletionProcessPollAfterFailureMs(undefined, new ApiError(502))).toBe(false);
  });
});

describe('workspaceArchivesPollMs', () => {
  it('reads often while an archive is being prepared, and not at all otherwise', () => {
    expect(workspaceArchivesPollMs(true, null)).toBe(3000);
    expect(workspaceArchivesPollMs(false, null)).toBe(false);
  });

  it('keeps reading, slowly, after a read that failed while an archive was being prepared', () => {
    expect(workspaceArchivesPollMs(true, new ApiError(502))).toBe(30_000);
    expect(workspaceArchivesPollMs(true, new Error('network'))).toBe(30_000);
  });

  it('stops on a refusal, and when nothing was being prepared', () => {
    expect(workspaceArchivesPollMs(true, new ApiError(403))).toBe(false);
    expect(workspaceArchivesPollMs(true, new ApiError(404))).toBe(false);
    expect(workspaceArchivesPollMs(false, new ApiError(502))).toBe(false);
  });
});
