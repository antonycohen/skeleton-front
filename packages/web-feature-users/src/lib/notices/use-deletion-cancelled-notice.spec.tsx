import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';

const mutate = vi.fn();
let userData: { id: string; deletionCancelledAt: string | null } | undefined;
const getUserById = vi.fn();

vi.mock('@skeleton/core-api', () => ({
  useGetUserById: (...args: unknown[]) => {
    getUserById(...args);
    return { data: userData };
  },
  useAcknowledgeDeletionCancellation: () => ({ mutate }),
}));
vi.mock('@skeleton/core-store-session', () => ({ useConnectedUser: () => ({ id: 'user-1' }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn() } }));

const { toast } = await import('sonner');
const { DeletionCancelledNotice } = await import('./use-deletion-cancelled-notice');

beforeEach(() => {
  vi.clearAllMocks();
  userData = undefined;
});

describe('DeletionCancelledNotice', () => {
  it('says once that the sign-in cancelled the deletion, then tells the API', () => {
    userData = { id: 'user-1', deletionCancelledAt: '2026-11-26T09:00:00Z' };

    const { rerender } = render(<DeletionCancelledNotice />);
    rerender(<DeletionCancelledNotice />);

    expect(toast.success).toHaveBeenCalledTimes(1);
    expect(toast.success).toHaveBeenCalledWith('Your account deletion was cancelled', {
      description: 'You signed in again before the deletion date, so your account was not deleted.',
      duration: 10_000,
    });
    expect(mutate).toHaveBeenCalledTimes(1);
    expect(mutate).toHaveBeenCalledWith({ userId: 'user-1' });
  });

  // The stamps are said once per page load (module state): each test below uses a stamp of its own
  it('does not say it again when it mounts again with the stamp still cached (the acknowledgement failed)', () => {
    userData = { id: 'user-1', deletionCancelledAt: '2026-11-26T10:00:00Z' };

    const first = render(<DeletionCancelledNotice />);
    first.unmount();
    render(<DeletionCancelledNotice />);

    expect(toast.success).toHaveBeenCalledTimes(1);
    expect(mutate).toHaveBeenCalledTimes(1);
  });

  it('says it for a later cancellation (a new stamp)', () => {
    userData = { id: 'user-1', deletionCancelledAt: '2026-11-26T11:00:00Z' };
    const { rerender } = render(<DeletionCancelledNotice />);
    userData = { id: 'user-1', deletionCancelledAt: '2026-11-27T11:00:00Z' };
    rerender(<DeletionCancelledNotice />);

    expect(toast.success).toHaveBeenCalledTimes(2);
    expect(mutate).toHaveBeenCalledTimes(2);
  });

  it('asks for the stamp in a query of its own, and never retries it', () => {
    render(<DeletionCancelledNotice />);

    expect(getUserById).toHaveBeenCalledWith(
      { id: 'user-1', fields: { id: null, deletionCancelledAt: null } },
      { enabled: true, retry: false },
    );
  });

  it('says nothing when no deletion was cancelled, or while it is unknown', () => {
    const { rerender } = render(<DeletionCancelledNotice />);
    userData = { id: 'user-1', deletionCancelledAt: null };
    rerender(<DeletionCancelledNotice />);

    expect(toast.success).not.toHaveBeenCalled();
    expect(mutate).not.toHaveBeenCalled();
  });
});
