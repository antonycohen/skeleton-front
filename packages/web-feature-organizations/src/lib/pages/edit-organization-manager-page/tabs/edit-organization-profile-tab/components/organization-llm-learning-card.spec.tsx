import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

const optOutMutate = vi.fn();

vi.mock('@skeleton/core-api', () => ({
  useUpdateOrganizationLlmLearningOptOut: () => ({
    mutate: optOutMutate,
    reset: vi.fn(),
    isPending: false,
    error: null,
  }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const { OrganizationLlmLearningCard } = await import('./organization-llm-learning-card');

const ORGANIZATION_ID = 'b7d1f3c2-0000-4000-8000-000000000001';

const renderCard = (
  llmLearningOptOut: boolean | null | undefined = false,
  unavailable = false,
) =>
  render(
    <OrganizationLlmLearningCard
      organizationId={ORGANIZATION_ID}
      llmLearningOptOut={llmLearningOptOut}
      unavailable={unavailable}
    />,
  );

beforeEach(() => vi.clearAllMocks());

describe('OrganizationLlmLearningCard', () => {
  it('shows the switch off for a workspace that did not opt out', () => {
    renderCard(false);

    expect((screen.getByRole('switch') as HTMLButtonElement).dataset.state).toBe('unchecked');
  });

  it('confirms the opt-out before calling the API', () => {
    renderCard(false);

    fireEvent.click(screen.getByRole('switch'));

    expect(optOutMutate).not.toHaveBeenCalled();
    expect(screen.getByText('Opt out of LLM learning?')).toBeTruthy();

    fireEvent.click(screen.getByText('Opt out'));

    expect(optOutMutate).toHaveBeenCalledWith({
      organizationId: ORGANIZATION_ID,
      optedOut: true,
    });
  });

  it('confirms opting back in, and leaves the switch alone on cancel', () => {
    renderCard(true);

    expect((screen.getByRole('switch') as HTMLButtonElement).dataset.state).toBe('checked');
    expect(screen.getByText(/Opted out: its runs, past and future/)).toBeTruthy();

    fireEvent.click(screen.getByRole('switch'));
    expect(screen.getByText('Opt back into LLM learning?')).toBeTruthy();

    fireEvent.click(screen.getByText('Cancel'));
    expect(optOutMutate).not.toHaveBeenCalled();
    expect(screen.queryByText('Opt back into LLM learning?')).toBeNull();
  });

  it('waits for the workspace before offering the switch', () => {
    renderCard(null);

    expect((screen.getByRole('switch') as HTMLButtonElement).disabled).toBe(true);
  });

  it('says so and keeps the switch off limits when the opt-out cannot be read', () => {
    renderCard(undefined, true);

    expect(screen.getByText('The opt-out could not be loaded.')).toBeTruthy();
    expect((screen.getByRole('switch') as HTMLButtonElement).disabled).toBe(true);
  });
});
