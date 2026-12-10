import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

const SECRET = 'skeleton_scim_t1_s3cr3t-value';

const mutate = vi.fn();
const reset = vi.fn();
let mutationState: { isPending: boolean; error: { error: string } | null } = {
  isPending: false,
  error: null,
};
let capturedOnSuccess: ((created: { token: string | null }) => void) | undefined;

vi.mock('@skeleton/core-api', () => ({
  useCreateScimToken: (options?: {
    onSuccess?: (created: { token: string | null }) => void;
  }) => {
    capturedOnSuccess = options?.onSuccess;
    return { mutate, reset, ...mutationState };
  },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn() } }));

const { act } = await import('react');
const { GenerateScimTokenModal } = await import('./generate-scim-token-modal');

const ORGANIZATION_ID = 'b7d1f3c2-0000-4000-8000-000000000001';

const renderModal = (onOpenChange = vi.fn()) => {
  const view = render(
    <GenerateScimTokenModal
      open
      onOpenChange={onOpenChange}
      organizationId={ORGANIZATION_ID}
    />,
  );
  return { ...view, onOpenChange };
};

const generate = () => {
  fireEvent.click(screen.getByText('Generate token'));
  act(() => capturedOnSuccess?.({ token: SECRET }));
};

const closeButton = () =>
  screen.getByRole('button', { name: 'Close' }) as HTMLButtonElement;

beforeEach(() => {
  vi.clearAllMocks();
  mutationState = { isPending: false, error: null };
  capturedOnSuccess = undefined;
});

describe('GenerateScimTokenModal', () => {
  it('generates nothing until asked', () => {
    renderModal();

    expect(mutate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Generate token'));
    expect(mutate).toHaveBeenCalledWith({ organizationId: ORGANIZATION_ID });
  });

  it('shows the value once generated, with a copy button and the once-only warning', () => {
    renderModal();
    generate();

    expect((screen.getByLabelText('SCIM token') as HTMLInputElement).value).toBe(SECRET);
    expect(screen.getByText('This token is shown only once.')).toBeTruthy();
    expect(screen.getByText('Copy to clipboard')).toBeTruthy();
  });

  it('cannot be closed before the admin says the token is saved', () => {
    const { onOpenChange } = renderModal();
    generate();

    expect(closeButton().disabled).toBe(true);
    // Escape is held back, and there is no corner cross to go around the button.
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.getAllByRole('button', { name: 'Close' })).toHaveLength(1);
    expect(screen.getByLabelText('SCIM token')).toBeTruthy();
  });

  // Closing mid-request would create a token nobody ever sees, holding one of the two slots.
  it('cannot be closed while the token is being generated', () => {
    mutationState = { isPending: true, error: null };
    const { onOpenChange } = renderModal();

    expect((screen.getByRole('button', { name: 'Cancel' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(onOpenChange).not.toHaveBeenCalled();
    expect(reset).not.toHaveBeenCalled();
  });

  it('closes once saved, and drops the value: state and mutation alike', () => {
    const { onOpenChange, rerender } = renderModal();
    generate();

    fireEvent.click(screen.getByRole('checkbox'));
    expect(closeButton().disabled).toBe(false);
    fireEvent.click(closeButton());

    expect(reset).toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);

    // Opened again, the dialog starts over: no value left to show.
    rerender(
      <GenerateScimTokenModal
        open
        onOpenChange={onOpenChange}
        organizationId={ORGANIZATION_ID}
      />,
    );
    expect(screen.queryByLabelText('SCIM token')).toBeNull();
    expect(screen.queryByDisplayValue(SECRET)).toBeNull();
    expect(screen.getByText('Generate token')).toBeTruthy();
  });

  it('resets the mutation when it goes away without being closed', () => {
    const { unmount } = renderModal();
    generate();

    unmount();

    expect(reset).toHaveBeenCalled();
  });

  // Two tokens exist already (409, 5702): the API says to revoke one first.
  it('shows the refusal and no value', () => {
    mutationState = {
      isPending: false,
      error: { error: 'Two SCIM tokens exist already: revoke one first' },
    };

    renderModal();

    expect(screen.getByText('Two SCIM tokens exist already: revoke one first')).toBeTruthy();
    expect(screen.queryByLabelText('SCIM token')).toBeNull();
  });
});
