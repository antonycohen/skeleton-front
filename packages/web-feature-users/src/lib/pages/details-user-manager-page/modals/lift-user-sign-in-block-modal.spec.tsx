import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ReadUser, mockUser } from '@skeleton/core-api-models';

const mutate = vi.fn();
let mutationState = { isPending: false };
let capturedOnSuccess: (() => void) | undefined;

vi.mock('@skeleton/core-api', () => ({
  useLiftUserSignInBlock: (options?: { onSuccess?: () => void }) => {
    capturedOnSuccess = options?.onSuccess;
    return { mutate, ...mutationState };
  },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const { act } = await import('react');
const { LiftUserSignInBlockModal } = await import('./lift-user-sign-in-block-modal');

const USER: ReadUser = {
  ...mockUser,
  id: 'a1a1a1a1-0000-4000-8000-000000000001',
  email: 'ada@acme.com',
  signInBlockedAt: '2026-09-20T10:00:00Z',
  signInBlockedBy: 'b7d1f3c2-0000-4000-8000-000000000001',
};

const renderModal = (onOpenChange = vi.fn()) => {
  render(
    <LiftUserSignInBlockModal
      open
      onOpenChange={onOpenChange}
      user={USER}
      blockedByLabel="Acme Workspace"
    />,
  );
  return { onOpenChange };
};

beforeEach(() => {
  vi.clearAllMocks();
  mutationState = { isPending: false };
});

describe('LiftUserSignInBlockModal', () => {
  it('names the user and the workspace, and reminds of the identity verification', () => {
    renderModal();

    expect(screen.getByText('Lift the sign-in block?')).toBeTruthy();
    expect(screen.getByText('User: ada@acme.com')).toBeTruthy();
    expect(screen.getByText(/The directory of Acme Workspace blocked this account/)).toBeTruthy();
    expect(screen.getByText(/after verifying the person's identity/)).toBeTruthy();
  });

  it('lifts the block only once confirmed, then closes', () => {
    const { onOpenChange } = renderModal();

    expect(mutate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Lift sign-in block' }));

    expect(mutate).toHaveBeenCalledWith({ userId: USER.id });
    act(() => capturedOnSuccess?.());
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('cancels without lifting', () => {
    const { onOpenChange } = renderModal();

    fireEvent.click(screen.getByText('Cancel'));

    expect(mutate).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('stays open while the block is being lifted', () => {
    mutationState = { isPending: true };
    const { onOpenChange } = renderModal();

    expect((screen.getByText('Cancel') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
