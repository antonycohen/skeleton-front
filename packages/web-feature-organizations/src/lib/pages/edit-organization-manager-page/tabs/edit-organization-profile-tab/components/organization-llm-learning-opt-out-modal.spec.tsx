import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

const mutate = vi.fn();
const reset = vi.fn();
let mutationState: { isPending: boolean; error: { error?: string; message?: string } | null } = {
  isPending: false,
  error: null,
};
const toastSuccess = vi.fn();
let capturedOnSuccess: (() => void) | undefined;

vi.mock('@skeleton/core-api', () => ({
  useUpdateOrganizationLlmLearningOptOut: (options?: { onSuccess?: () => void }) => {
    capturedOnSuccess = options?.onSuccess;
    return { mutate, reset, ...mutationState };
  },
}));

vi.mock('sonner', () => ({
  toast: { success: (...args: unknown[]) => toastSuccess(...args) },
}));

const { OrganizationLlmLearningOptOutModal } = await import(
  './organization-llm-learning-opt-out-modal'
);

const ORGANIZATION_ID = 'b7d1f3c2-0000-4000-8000-000000000001';

beforeEach(() => {
  vi.clearAllMocks();
  mutationState = { isPending: false, error: null };
  capturedOnSuccess = undefined;
});

describe('OrganizationLlmLearningOptOutModal', () => {
  // Opting out keeps the recording (support and costs need it): only learning stops, for the past
  // runs as well.
  it('says the runs are still recorded but kept out of learning, retroactively, and opts out on confirmation', () => {
    render(
      <OrganizationLlmLearningOptOutModal
        open
        onOpenChange={vi.fn()}
        organizationId={ORGANIZATION_ID}
        optedOut
      />,
    );

    expect(screen.getByText('Opt out of LLM learning?')).toBeTruthy();
    expect(screen.getByText(/LLM runs are still recorded/)).toBeTruthy();
    expect(screen.getByText(/none of them is used to improve prompts any more/)).toBeTruthy();
    expect(screen.getByText(/retroactively, to the runs already recorded/)).toBeTruthy();

    fireEvent.click(screen.getByText('Opt out'));

    expect(mutate).toHaveBeenCalledWith({ organizationId: ORGANIZATION_ID, optedOut: true });
  });

  it('says opting back in is retroactive too, and leaves everything alone on cancel', () => {
    const onOpenChange = vi.fn();
    render(
      <OrganizationLlmLearningOptOutModal
        open
        onOpenChange={onOpenChange}
        organizationId={ORGANIZATION_ID}
        optedOut={false}
      />,
    );

    expect(screen.getByText('Opt back into LLM learning?')).toBeTruthy();
    expect(screen.getByText(/runs recorded while it was opted out become usable as well/)).toBeTruthy();

    fireEvent.click(screen.getByText('Cancel'));
    expect(mutate).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);

    fireEvent.click(screen.getByText('Opt back in'));
    expect(mutate).toHaveBeenCalledWith({ organizationId: ORGANIZATION_ID, optedOut: false });
  });

  it('closes on success and says so', () => {
    const onOpenChange = vi.fn();
    render(
      <OrganizationLlmLearningOptOutModal
        open
        onOpenChange={onOpenChange}
        organizationId={ORGANIZATION_ID}
        optedOut
      />,
    );

    capturedOnSuccess?.();

    expect(toastSuccess).toHaveBeenCalledWith('This workspace is opted out of LLM learning');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('stays open on the API refusal and shows its message', () => {
    mutationState = { isPending: false, error: { error: 'Access denied' } };
    const onOpenChange = vi.fn();

    render(
      <OrganizationLlmLearningOptOutModal
        open
        onOpenChange={onOpenChange}
        organizationId={ORGANIZATION_ID}
        optedOut
      />,
    );

    expect(screen.getByText('Access denied')).toBeTruthy();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('shows a message even for an error the API did not word, and forgets it once closed', () => {
    mutationState = { isPending: false, error: { message: 'Network Error' } };
    const onOpenChange = vi.fn();

    render(
      <OrganizationLlmLearningOptOutModal
        open
        onOpenChange={onOpenChange}
        organizationId={ORGANIZATION_ID}
        optedOut
      />,
    );

    expect(screen.getByText('Network Error')).toBeTruthy();
    fireEvent.click(screen.getByText('Cancel'));
    expect(reset).toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
