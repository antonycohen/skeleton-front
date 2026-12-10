import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReadWorkspaceArchive } from '@skeleton/core-api-models';

const ORGANIZATION_ID = 'b7d1f3c2-0000-4000-8000-000000000001';

type RequestOptions = {
  onSuccess?: (archive: ReadWorkspaceArchive) => void;
  onError?: (failure: { httpCode: number; error: string }) => void;
};

const requestMutate = vi.fn();
const downloadMutateAsync = vi.fn();
const downloadFile = vi.fn();
let requestOptions: RequestOptions = {};
let archivesQuery: {
  data: unknown;
  isPending: boolean;
  isError: boolean;
  error: { httpCode: number } | null;
  dataUpdatedAt?: number;
};

vi.mock('@skeleton/core-api', () => ({
  useGetWorkspaceArchives: () => archivesQuery,
  useRequestWorkspaceArchive: (options: RequestOptions) => {
    requestOptions = options;
    return { mutate: requestMutate, isPending: false };
  },
  useDownloadWorkspaceArchive: () => ({ mutateAsync: downloadMutateAsync, isPending: false, variables: undefined }),
}));

vi.mock('./download-file', () => ({ downloadFile: (...args: unknown[]) => downloadFile(...args) }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

const { toast } = await import('sonner');
const { WorkspaceArchiveCard } = await import('./workspace-archive-card');

const archive = (overrides: Partial<ReadWorkspaceArchive>): ReadWorkspaceArchive =>
  ({
    id: 'a0000000-0000-4000-8000-000000000001',
    status: 'finished',
    step: 'finished',
    steps: [],
    requestedAt: '2026-11-26T10:00:00Z',
    finishedAt: '2026-11-26T10:05:00Z',
    expiresAt: '2099-12-03T10:05:00Z',
    fileSize: 2_000_000,
    ...overrides,
  }) as ReadWorkspaceArchive;

const listed = (...archives: ReadWorkspaceArchive[]) => {
  archivesQuery = { data: { data: archives }, isPending: false, isError: false, error: null, dataUpdatedAt: 1 };
};

beforeEach(() => {
  vi.clearAllMocks();
  requestOptions = {};
  listed();
});

describe('WorkspaceArchiveCard', () => {
  it('offers a first archive when there is none, says the requests are audited, and asks for it', () => {
    render(<WorkspaceArchiveCard organizationId={ORGANIZATION_ID} />);

    expect(screen.getByText(/no archive yet/i)).toBeTruthy();
    expect(screen.getByText(/each request and download is recorded/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /request an archive/i }));
    expect(requestMutate).toHaveBeenCalledWith({ organizationId: ORGANIZATION_ID });
  });

  it('downloads a ready archive, and says until when', async () => {
    listed(archive({}));
    render(<WorkspaceArchiveCard organizationId={ORGANIZATION_ID} />);

    expect(screen.getByText('Ready')).toBeTruthy();
    expect(screen.getByText(/available until/i)).toBeTruthy();
    const zip = new Blob(['PK'], { type: 'application/zip' });
    downloadMutateAsync.mockResolvedValueOnce(zip);
    fireEvent.click(screen.getByRole('button', { name: /download/i }));

    expect(downloadMutateAsync).toHaveBeenCalledWith({
      organizationId: ORGANIZATION_ID,
      archiveId: 'a0000000-0000-4000-8000-000000000001',
    });
    // Saved from the click's own promise: a per-call callback would not run once the card unmounted
    await vi.waitFor(() =>
      expect(downloadFile).toHaveBeenCalledWith(zip, `skeleton-workspace-archive-${ORGANIZATION_ID}-2026-11-26.zip`),
    );
  });

  it('saves the file even when the card is gone by the time the download ends', async () => {
    listed(archive({}));
    let finish: (blob: Blob) => void = () => undefined;
    downloadMutateAsync.mockReturnValueOnce(new Promise<Blob>((resolve) => (finish = resolve)));
    const { unmount } = render(<WorkspaceArchiveCard organizationId={ORGANIZATION_ID} />);
    fireEvent.click(screen.getByRole('button', { name: /download/i }));

    unmount();
    const zip = new Blob(['PK'], { type: 'application/zip' });
    finish(zip);

    await vi.waitFor(() => expect(downloadFile).toHaveBeenCalledWith(zip, expect.stringContaining(ORGANIZATION_ID)));
  });

  it('shows the progress of a running archive, and waits before another request', () => {
    listed(
      archive({
        status: 'ongoing',
        step: 'archiving',
        runningUntil: '2099-01-01T00:00:00Z',
        steps: [
          { name: 'members', step: 'archiving_done', status: 'done' },
          { name: 'media', step: 'archiving', status: 'running' },
        ],
      }),
    );
    render(<WorkspaceArchiveCard organizationId={ORGANIZATION_ID} />);

    expect(screen.getByText(/1 of 2 parts collected/i)).toBeTruthy();
    expect((screen.getByRole('button', { name: /request a new archive/i }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole('button', { name: /^download$/i })).toBeNull();
  });

  it('says why an archive failed, and that an expired one is gone', () => {
    listed(
      archive({ status: 'error', errorCode: 'archive_too_large' }),
      archive({ id: 'a0000000-0000-4000-8000-000000000002', status: 'expired' }),
    );
    render(<WorkspaceArchiveCard organizationId={ORGANIZATION_ID} />);

    expect(screen.getByText(/more data than one archive can carry/i)).toBeTruthy();
    expect(screen.getByText(/its file was deleted/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^download$/i })).toBeNull();
  });

  it('says the environment has no archive storage when a request is refused with 5904, and the list read again keeps it', () => {
    const { rerender } = render(<WorkspaceArchiveCard organizationId={ORGANIZATION_ID} />);

    fireEvent.click(screen.getByRole('button', { name: /request an archive/i }));
    act(() => requestOptions.onError?.({ httpCode: 503, errorCode: 5904, error: 'Workspace archives are not available' } as never));
    expect(screen.getByText(/no archive storage is configured/i)).toBeTruthy();

    // The list is read again right after (the refusal invalidates it): the state stays
    archivesQuery = { ...archivesQuery, dataUpdatedAt: Date.now() + 1000 };
    rerender(<WorkspaceArchiveCard organizationId={ORGANIZATION_ID} />);
    expect(screen.getByText(/no archive storage is configured/i)).toBeTruthy();
    // Never locked by this state alone: a new request is how a storage that came back is found
    expect((screen.getByRole('button', { name: /request an archive/i }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('says the same when a download is refused with 5904, and the list read again keeps it', async () => {
    listed(archive({}));
    const { rerender } = render(<WorkspaceArchiveCard organizationId={ORGANIZATION_ID} />);
    downloadMutateAsync.mockRejectedValueOnce({ httpCode: 503, errorCode: 5904, error: 'unavailable' });

    fireEvent.click(screen.getByRole('button', { name: /download/i }));
    await screen.findByText(/no archive storage is configured/i);

    archivesQuery = { ...archivesQuery, dataUpdatedAt: Date.now() + 1000 };
    rerender(<WorkspaceArchiveCard organizationId={ORGANIZATION_ID} />);
    expect(screen.getByText(/no archive storage is configured/i)).toBeTruthy();
  });

  it('reads a 503 without that code as a passing failure, not as a missing storage', () => {
    render(<WorkspaceArchiveCard organizationId={ORGANIZATION_ID} />);

    fireEvent.click(screen.getByRole('button', { name: /request an archive/i }));
    act(() => requestOptions.onError?.({ httpCode: 503, error: 'Service Unavailable' }));

    expect(toast.error).toHaveBeenLastCalledWith(
      'The archive could not be requested. Try again; ask engineering if it keeps failing.',
    );
    expect(screen.queryByText(/no archive storage is configured/i)).toBeNull();
    expect((screen.getByRole('button', { name: /request an archive/i }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('forgets a missing storage once a request or a download succeeds', async () => {
    listed(archive({}));
    render(<WorkspaceArchiveCard organizationId={ORGANIZATION_ID} />);
    const refuse = () =>
      act(() => requestOptions.onError?.({ httpCode: 503, errorCode: 5904, error: 'unavailable' } as never));

    refuse();
    expect(screen.getByText(/no archive storage is configured/i)).toBeTruthy();
    act(() => requestOptions.onSuccess?.(archive({ id: 'a0000000-0000-4000-8000-000000000009', status: 'init' })));
    expect(screen.queryByText(/no archive storage is configured/i)).toBeNull();

    refuse();
    expect(screen.getByText(/no archive storage is configured/i)).toBeTruthy();
    downloadMutateAsync.mockResolvedValueOnce(new Blob(['PK']));
    fireEvent.click(screen.getByRole('button', { name: /download/i }));
    await vi.waitFor(() => expect(screen.queryByText(/no archive storage is configured/i)).toBeNull());
  });

  it('shows an archive with a status it does not know as received, never as being prepared', () => {
    listed(archive({ status: 'paused' as never, steps: [{ name: 'members', step: 'archiving', status: 'running' }] }));
    render(<WorkspaceArchiveCard organizationId={ORGANIZATION_ID} />);

    expect(screen.getByText('paused')).toBeTruthy();
    expect(screen.queryByText('Being prepared')).toBeNull();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('says what a failed request means, never the message of the backend', () => {
    render(<WorkspaceArchiveCard organizationId={ORGANIZATION_ID} />);

    act(() => requestOptions.onError?.({ httpCode: 403, error: 'Access Denied: organization:x:archive:*' }));
    expect(toast.error).toHaveBeenLastCalledWith('Your account is not allowed to request an archive of this workspace.');
    act(() => requestOptions.onError?.({ httpCode: 500, error: 'org.hibernate.exception.JDBCConnectionException' }));
    expect(toast.error).toHaveBeenLastCalledWith(
      'The archive could not be requested. Try again; ask engineering if it keeps failing.',
    );
    act(() => requestOptions.onError?.({ httpCode: 409, error: 'conflict' }));
    expect(toast.error).toHaveBeenLastCalledWith(expect.stringMatching(/being prepared already/));
    expect(vi.mocked(toast.error).mock.calls.flat().join(' ')).not.toMatch(/hibernate|Access Denied/);
  });

  it('says requested for a new archive', () => {
    render(<WorkspaceArchiveCard organizationId={ORGANIZATION_ID} />);
    fireEvent.click(screen.getByRole('button', { name: /request an archive/i }));

    act(() => requestOptions.onSuccess?.(
      archive({ id: 'a0000000-0000-4000-8000-000000000009', status: 'init', requestedAt: new Date().toISOString() }),
    ));

    expect(toast.success).toHaveBeenLastCalledWith('Archive requested: it is being prepared');
  });

  it('says restarted for the archive that was stuck at the click, whatever the list holds by the answer', () => {
    const stuck = archive({ id: 'a0000000-0000-4000-8000-000000000007', status: 'ongoing', runningUntil: '2020-01-01T00:00:00Z' });
    listed(stuck);
    const { rerender } = render(<WorkspaceArchiveCard organizationId={ORGANIZATION_ID} />);
    fireEvent.click(screen.getByRole('button', { name: /request a new archive/i }));
    // The list was read again meanwhile and no longer holds it
    listed();
    rerender(<WorkspaceArchiveCard organizationId={ORGANIZATION_ID} />);

    act(() => requestOptions.onSuccess?.(stuck));

    expect(toast.success).toHaveBeenLastCalledWith('The stuck archive was started again.');
  });

  it('says being prepared already for an archive asked for before the click, which the list did not show yet', () => {
    render(<WorkspaceArchiveCard organizationId={ORGANIZATION_ID} />);
    fireEvent.click(screen.getByRole('button', { name: /request an archive/i }));

    act(() => requestOptions.onSuccess?.(archive({
      id: 'a0000000-0000-4000-8000-000000000008',
      status: 'ongoing',
      requestedAt: new Date(Date.now() - 10 * 60_000).toISOString(),
      runningUntil: '2099-01-01T00:00:00Z',
    })));

    expect(toast.info).toHaveBeenCalledWith(expect.stringMatching(/being prepared already/));
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('turns an archive into stuck when it passes its limit, with no new data from the poll', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-11-27T10:00:00Z'));
      listed(archive({ status: 'ongoing', step: 'archiving', runningUntil: '2026-11-27T10:00:05Z' }));
      render(<WorkspaceArchiveCard organizationId={ORGANIZATION_ID} />);
      expect(screen.getByText('Being prepared')).toBeTruthy();
      expect((screen.getByRole('button', { name: /request a new archive/i }) as HTMLButtonElement).disabled).toBe(true);

      act(() => {
        vi.advanceTimersByTime(6000);
      });

      expect(screen.getByText('Stuck')).toBeTruthy();
      expect((screen.getByRole('button', { name: /request a new archive/i }) as HTMLButtonElement).disabled).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps two rows without an id apart', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    listed(archive({ id: null }), archive({ id: null, status: 'expired' }));
    render(<WorkspaceArchiveCard organizationId={ORGANIZATION_ID} />);

    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(errors.mock.calls.flat().join(' ')).not.toMatch(/same key/);
    errors.mockRestore();
  });

  it('shows an archive running past the time the backend allows as stuck, and offers a new request', () => {
    listed(archive({ status: 'ongoing', step: 'archiving', runningUntil: '2020-01-01T00:00:00Z' }));
    render(<WorkspaceArchiveCard organizationId={ORGANIZATION_ID} />);

    expect(screen.getByText('Stuck')).toBeTruthy();
    expect(screen.getByText(/it is stuck/i)).toBeTruthy();
    expect((screen.getByRole('button', { name: /request a new archive/i }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('waits before another request while an archive beyond the rows shown is running', () => {
    const finished = Array.from({ length: 5 }, (_, i) =>
      archive({ id: `a0000000-0000-4000-8000-00000000001${i}` }),
    );
    listed(...finished, archive({ id: 'a0000000-0000-4000-8000-000000000020', status: 'init', runningUntil: '2099-01-01T00:00:00Z' }));
    render(<WorkspaceArchiveCard organizationId={ORGANIZATION_ID} />);

    expect((screen.getByRole('button', { name: /request a new archive/i }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('says why a download failed, from its status or its error code', async () => {
    listed(archive({}));
    render(<WorkspaceArchiveCard organizationId={ORGANIZATION_ID} />);
    const failWith = async (failure: { httpCode: number; errorCode?: number }) => {
      downloadMutateAsync.mockRejectedValueOnce({ error: 'raw', errorCode: 0, ...failure });
      const errors = vi.mocked(toast.error).mock.calls.length;
      fireEvent.click(screen.getByRole('button', { name: /download/i }));
      await vi.waitFor(() =>
        expect(vi.mocked(toast.error).mock.calls.length + (failure.errorCode === 5904 ? 1 : 0)).toBeGreaterThan(errors),
      );
    };

    await failWith({ httpCode: 410 });
    expect(toast.error).toHaveBeenLastCalledWith('This archive has expired: request a new one.');
    await failWith({ httpCode: 400, errorCode: 5903 });
    expect(toast.error).toHaveBeenLastCalledWith('This archive has expired: request a new one.');
    await failWith({ httpCode: 403 });
    expect(toast.error).toHaveBeenLastCalledWith('Your account is not allowed to download archives of this workspace.');
    await failWith({ httpCode: 500 });
    expect(toast.error).toHaveBeenLastCalledWith('The archive could not be downloaded.');
    await failWith({ httpCode: 503 });
    expect(toast.error).toHaveBeenLastCalledWith('The archive could not be downloaded.');
    expect(screen.queryByText(/no archive storage is configured/i)).toBeNull();
    await failWith({ httpCode: 503, errorCode: 5904 });
    await screen.findByText(/no archive storage is configured/i);
  });

  it('waits, and says why, once the workspace is deleted or its date has passed', () => {
    const { unmount } = render(<WorkspaceArchiveCard organizationId={ORGANIZATION_ID} status="deleted" />);
    expect(screen.getByText(/no archive of it can be produced any more/i)).toBeTruthy();
    expect((screen.getByRole('button', { name: /request an archive/i }) as HTMLButtonElement).disabled).toBe(true);
    unmount();

    render(<WorkspaceArchiveCard organizationId={ORGANIZATION_ID} deleteAt="2020-01-01T00:00:00Z" status="active" />);
    expect((screen.getByRole('button', { name: /request an archive/i }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByText(/will be deleted on/i)).toBeNull();
  });

  it('warns of a pending deletion', () => {
    render(<WorkspaceArchiveCard organizationId={ORGANIZATION_ID} deleteAt="2099-01-01T00:00:00Z" />);

    expect(screen.getByText(/will be deleted on/i)).toBeTruthy();
  });

  it('says so to an account the API refuses', () => {
    archivesQuery = { data: undefined, isPending: false, isError: true, error: { httpCode: 403 } };
    render(<WorkspaceArchiveCard organizationId={ORGANIZATION_ID} />);

    expect(screen.getByText(/not allowed to produce or download archives/i)).toBeTruthy();
    expect((screen.getByRole('button', { name: /request an archive/i }) as HTMLButtonElement).disabled).toBe(true);
  });
});
