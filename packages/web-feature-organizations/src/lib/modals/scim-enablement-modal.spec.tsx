import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

const mutate = vi.fn();
let mutationState: { isPending: boolean; error: { error: string } | null } = {
  isPending: false,
  error: null,
};
const toastSuccess = vi.fn();
let capturedOnSuccess: (() => void) | undefined;

vi.mock('@skeleton/core-api', () => ({
  useUpdateScimEnablement: (options?: { onSuccess?: () => void }) => {
    capturedOnSuccess = options?.onSuccess;
    return { mutate, ...mutationState };
  },
}));

vi.mock('sonner', () => ({ toast: { success: (...args: unknown[]) => toastSuccess(...args) } }));

const { ScimEnablementModal } = await import('./scim-enablement-modal');

const ORGANIZATION_ID = 'b7d1f3c2-0000-4000-8000-000000000001';

beforeEach(() => {
  vi.clearAllMocks();
  mutationState = { isPending: false, error: null };
  capturedOnSuccess = undefined;
});

describe('ScimEnablementModal', () => {
  it('switches provisioning on on confirmation', () => {
    render(
      <ScimEnablementModal
        open
        onOpenChange={vi.fn()}
        organizationId={ORGANIZATION_ID}
        enabled
      />,
    );

    fireEvent.click(screen.getByText('Switch on'));

    expect(mutate).toHaveBeenCalledWith({ organizationId: ORGANIZATION_ID, enabled: true });
  });

  it('says plainly that switching off deprovisions nobody and stops the tokens', () => {
    render(
      <ScimEnablementModal
        open
        onOpenChange={vi.fn()}
        organizationId={ORGANIZATION_ID}
        enabled={false}
      />,
    );

    expect(screen.getByText(/Nobody is deprovisioned/)).toBeTruthy();
    expect(screen.getByText(/its tokens stop working/)).toBeTruthy();
  });

  it('switches it off on confirmation, and changes nothing on cancel', () => {
    const onOpenChange = vi.fn();
    render(
      <ScimEnablementModal
        open
        onOpenChange={onOpenChange}
        organizationId={ORGANIZATION_ID}
        enabled={false}
      />,
    );

    fireEvent.click(screen.getByText('Cancel'));
    expect(mutate).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);

    fireEvent.click(screen.getByText('Switch off'));
    expect(mutate).toHaveBeenCalledWith({ organizationId: ORGANIZATION_ID, enabled: false });
  });

  it('closes on success and says so', () => {
    const onOpenChange = vi.fn();
    render(
      <ScimEnablementModal
        open
        onOpenChange={onOpenChange}
        organizationId={ORGANIZATION_ID}
        enabled
      />,
    );

    capturedOnSuccess?.();

    expect(toastSuccess).toHaveBeenCalledWith('SCIM provisioning is switched on');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  // A prerequisite went missing since the card was loaded (409, 5701): the message says which.
  it('stays open on the API refusal and shows its message', () => {
    mutationState = {
      isPending: false,
      error: { error: 'SCIM provisioning cannot be switched on yet: verify a domain' },
    };
    const onOpenChange = vi.fn();

    render(
      <ScimEnablementModal
        open
        onOpenChange={onOpenChange}
        organizationId={ORGANIZATION_ID}
        enabled
      />,
    );

    expect(
      screen.getByText('SCIM provisioning cannot be switched on yet: verify a domain'),
    ).toBeTruthy();
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
