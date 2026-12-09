import { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const optOutOfLlmLearningApi = vi.fn();
const optBackIntoLlmLearningApi = vi.fn();

vi.mock('../../api', () => ({
  skeletonApi: {
    organizations: {
      optOutOfLlmLearning: (...args: unknown[]) => optOutOfLlmLearningApi(...args),
      optBackIntoLlmLearning: (...args: unknown[]) => optBackIntoLlmLearningApi(...args),
    },
  },
}));

const { useUpdateOrganizationLlmLearningOptOut } = await import(
  './use-update-organization-llm-learning-opt-out'
);

const ORGANIZATION_ID = 'b7d1f3c2-0000-4000-8000-000000000001';
const OTHER_ORGANIZATION_ID = 'b7d1f3c2-0000-4000-8000-000000000002';

let queryClient: QueryClient;

const renderUpdate = (
  options?: Parameters<typeof useUpdateOrganizationLlmLearningOptOut>[0],
) => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(() => useUpdateOrganizationLlmLearningOptOut(options), { wrapper });
};

beforeEach(() => {
  vi.clearAllMocks();
  queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
});

describe('useUpdateOrganizationLlmLearningOptOut', () => {
  it('posts to opt the workspace out', async () => {
    optOutOfLlmLearningApi.mockResolvedValue({ id: ORGANIZATION_ID, llmLearningOptOut: true });

    const { result } = renderUpdate();
    const organization = await result.current.mutateAsync({
      organizationId: ORGANIZATION_ID,
      optedOut: true,
    });

    expect(optOutOfLlmLearningApi).toHaveBeenCalledWith(ORGANIZATION_ID);
    expect(optBackIntoLlmLearningApi).not.toHaveBeenCalled();
    expect(organization).toEqual({ id: ORGANIZATION_ID, llmLearningOptOut: true });
  });

  it('deletes the opt-out to opt it back in', async () => {
    optBackIntoLlmLearningApi.mockResolvedValue({ id: ORGANIZATION_ID, llmLearningOptOut: false });

    const { result } = renderUpdate();
    await result.current.mutateAsync({ organizationId: ORGANIZATION_ID, optedOut: false });

    expect(optBackIntoLlmLearningApi).toHaveBeenCalledWith(ORGANIZATION_ID);
    expect(optOutOfLlmLearningApi).not.toHaveBeenCalled();
  });

  // The switch is retroactive: every recorded run of the workspace changes its `learningAllowed`,
  // so the run lists and the run pages follow the organization.
  it('invalidates the organization, the workspace lists and the LLM runs', async () => {
    optOutOfLlmLearningApi.mockResolvedValue({ id: ORGANIZATION_ID, llmLearningOptOut: true });
    queryClient.setQueryData(['organization', ORGANIZATION_ID, { llmLearningOptOut: null }], {
      llmLearningOptOut: false,
    });
    queryClient.setQueryData(['organizations', {}], { data: [] });
    queryClient.setQueryData(['llm-runs', {}], { data: [] });
    queryClient.setQueryData(['llm-run', 'r1', undefined], { learningAllowed: true });
    queryClient.setQueryData(['organization', OTHER_ORGANIZATION_ID, { llmLearningOptOut: null }], {
      llmLearningOptOut: false,
    });

    const { result } = renderUpdate();
    await result.current.mutateAsync({ organizationId: ORGANIZATION_ID, optedOut: true });

    await waitFor(() => {
      expect(
        queryClient.getQueryState(['organization', ORGANIZATION_ID, { llmLearningOptOut: null }])
          ?.isInvalidated,
      ).toBe(true);
      expect(queryClient.getQueryState(['organizations', {}])?.isInvalidated).toBe(true);
      expect(queryClient.getQueryState(['llm-runs', {}])?.isInvalidated).toBe(true);
      expect(queryClient.getQueryState(['llm-run', 'r1', undefined])?.isInvalidated).toBe(true);
    });
    expect(
      queryClient.getQueryState(['organization', OTHER_ORGANIZATION_ID, { llmLearningOptOut: null }])
        ?.isInvalidated,
    ).toBe(false);
  });

  it('invalidates nothing and surfaces the API error when the switch is refused', async () => {
    const refusal = Object.assign(new Error('Access denied'), { httpCode: 403 });
    optOutOfLlmLearningApi.mockRejectedValue(refusal);
    queryClient.setQueryData(['organization', ORGANIZATION_ID, { llmLearningOptOut: null }], {
      llmLearningOptOut: false,
    });
    const onError = vi.fn();

    const { result } = renderUpdate({ onError });
    await expect(
      result.current.mutateAsync({ organizationId: ORGANIZATION_ID, optedOut: true }),
    ).rejects.toBe(refusal);

    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0]).toBe(refusal);
    expect(
      queryClient.getQueryState(['organization', ORGANIZATION_ID, { llmLearningOptOut: null }])
        ?.isInvalidated,
    ).toBe(false);
  });

  it('still runs a caller-supplied onSuccess', async () => {
    const onSuccess = vi.fn();
    optOutOfLlmLearningApi.mockResolvedValue({ id: ORGANIZATION_ID, llmLearningOptOut: true });

    const { result } = renderUpdate({ onSuccess });
    await result.current.mutateAsync({ organizationId: ORGANIZATION_ID, optedOut: true });

    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(onSuccess.mock.calls[0][0]).toEqual({ id: ORGANIZATION_ID, llmLearningOptOut: true });
  });
});
