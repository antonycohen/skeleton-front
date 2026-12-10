import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReadWorkspaceDeletionProcess } from '@skeleton/core-api-models';

const ORGANIZATION_ID = 'b7d1f3c2-0000-4000-8000-000000000001';

let processQuery: { data: unknown; isPending: boolean; isError: boolean; error: { httpCode: number } | null };

const cancelDeletion = vi.fn();

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@skeleton/core-api', () => ({
  useGetWorkspaceDeletionProcess: () => processQuery,
  useCancelOrganizationDeletion: () => ({ mutate: cancelDeletion, isPending: false }),
}));

const { OrganizationDeletionCard } = await import('./organization-deletion-card');

beforeEach(() => {
  processQuery = { data: undefined, isPending: false, isError: true, error: { httpCode: 404 } };
  cancelDeletion.mockReset();
});

describe('OrganizationDeletionCard', () => {
  it('says no deletion was asked for when there is no process and no date', () => {
    render(<OrganizationDeletionCard organizationId={ORGANIZATION_ID} deleteAt={null} status="active" />);

    expect(screen.getByText(/no deletion was asked for/i)).toBeTruthy();
  });

  it('says a scheduled deletion has not started', () => {
    render(<OrganizationDeletionCard organizationId={ORGANIZATION_ID} deleteAt="2099-01-01T00:00:00Z" status="active" />);

    expect(screen.getByText(/not due yet/i)).toBeTruthy();
  });

  it('cancels a pending deletion, as the workspace admin can from the dashboard', () => {
    render(<OrganizationDeletionCard organizationId={ORGANIZATION_ID} deleteAt="2099-01-01T00:00:00Z" status="active" />);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel deletion' }));
    expect(cancelDeletion).toHaveBeenCalledWith({ organizationId: ORGANIZATION_ID });
  });

  it('offers no cancellation when no deletion was asked for', () => {
    render(<OrganizationDeletionCard organizationId={ORGANIZATION_ID} deleteAt={null} status="active" />);

    expect(screen.queryByRole('button', { name: 'Cancel deletion' })).toBeNull();
  });

  it('shows a failed process, its module in error and the log, read-only', () => {
    processQuery = {
      data: {
        id: 'p0000000-0000-4000-8000-000000000001',
        organizationId: ORGANIZATION_ID,
        status: 'error',
        step: 'deleting',
        attempts: 3,
        errorCode: 'archiver_failed',
        errorMessage: 'media failed',
        steps: [
          { name: 'members', step: 'deleting_done', status: 'done', itemCount: 4 },
          { name: 'media', step: 'deleting_error', status: 'error', errorCode: 'IllegalStateException' },
        ],
        log: [{ at: '2026-11-26T10:00:00Z', step: 'deleting', message: 'media failed' }],
      } satisfies Partial<ReadWorkspaceDeletionProcess>,
      isPending: false,
      isError: false,
      error: null,
    };
    render(<OrganizationDeletionCard organizationId={ORGANIZATION_ID} deleteAt="2026-11-26T00:00:00Z" status="deleted" />);

    expect(screen.getByText(/failed, retried with a growing delay/i)).toBeTruthy();
    expect(screen.getByText('media')).toBeTruthy();
    expect(screen.getByText(/IllegalStateException/)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows an expired process, and a status it does not know as the API wrote it', () => {
    const process = (status: string) => ({
      data: { id: 'p0000000-0000-4000-8000-000000000001', status, step: 'finished', steps: [{ name: null, status: 'done' }, { name: null, status: 'done' }] },
      isPending: false,
      isError: false,
      error: null,
    });
    processQuery = process('expired');
    const { unmount } = render(
      <OrganizationDeletionCard organizationId={ORGANIZATION_ID} deleteAt="2026-11-26T00:00:00Z" status="deleted" />,
    );
    expect(screen.getByText('Expired')).toBeTruthy();
    unmount();

    processQuery = process('paused');
    render(<OrganizationDeletionCard organizationId={ORGANIZATION_ID} deleteAt="2026-11-26T00:00:00Z" status="deleted" />);
    expect(screen.getByText('paused')).toBeTruthy();
    expect(screen.queryByText('Waiting')).toBeNull();
  });

  it('prints its dates as the archive card does', () => {
    render(<OrganizationDeletionCard organizationId={ORGANIZATION_ID} deleteAt="2026-12-11T09:00:00Z" status="active" />);

    expect(screen.getByText(/December 11, 2026/)).toBeTruthy();
  });

  it('names the workspace status it knows, shows another as received, and none as a dash', () => {
    const { unmount } = render(<OrganizationDeletionCard organizationId={ORGANIZATION_ID} deleteAt={null} status="active" />);
    expect(screen.getByText('Active')).toBeTruthy();
    unmount();

    const second = render(<OrganizationDeletionCard organizationId={ORGANIZATION_ID} deleteAt={null} status="suspended" />);
    expect(screen.getByText('suspended')).toBeTruthy();
    expect(screen.queryByText('Active')).toBeNull();
    second.unmount();

    render(<OrganizationDeletionCard organizationId={ORGANIZATION_ID} deleteAt={null} status={null} />);
    expect(screen.queryByText('Active')).toBeNull();
  });
});
