import { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const acceptTermsApi = vi.fn();
const updateTermsExemptionApi = vi.fn();

vi.mock('../../api', () => ({
  skeletonApi: {
    organizations: {
      acceptTerms: (...args: unknown[]) => acceptTermsApi(...args),
      updateTermsExemption: (...args: unknown[]) => updateTermsExemptionApi(...args),
    },
  },
  ApiError: class extends Error {},
}));

const { useAcceptOrganizationTerms } = await import('./use-accept-organization-terms');
const { useUpdateOrganizationTermsExemption } = await import('./use-update-organization-terms-exemption');
const {
  ORGANIZATION_TERMS_DETAILS_FIELDS,
  ORGANIZATION_TERMS_FIELDS,
  organizationTermsDetailsQueryKey,
  organizationTermsQueryKey,
} = await import('./use-get-organization-terms');

const ORGANIZATION_ID = 'b7d1f3c2-0000-4000-8000-000000000001';
const OTHER_ORGANIZATION_ID = 'b7d1f3c2-0000-4000-8000-000000000002';

// Test versions: what the API answers, never typed by the app
const SHOWN = [
  { document: 'terms-of-service', version: 'tos-test-7' },
  { document: 'dpa', version: 'dpa-test-4' },
];

const pendingTerms = { accepted: false, promptHidden: false, canAccept: true, documents: [] };
const acceptedTerms = { ...pendingTerms, accepted: true, acceptedAt: '2026-11-26T10:00:00Z' };

let queryClient: QueryClient;

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

beforeEach(() => {
  vi.clearAllMocks();
  // As the apps configure it: nothing goes stale on its own
  queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  queryClient.setQueryData(organizationTermsQueryKey(ORGANIZATION_ID), { id: ORGANIZATION_ID, terms: pendingTerms });
  queryClient.setQueryData(organizationTermsQueryKey(OTHER_ORGANIZATION_ID), { id: OTHER_ORGANIZATION_ID, terms: pendingTerms });
});

describe('useAcceptOrganizationTerms', () => {
  it('sends the versions shown, and puts the answer in the cache of that workspace only', async () => {
    acceptTermsApi.mockResolvedValue({ id: ORGANIZATION_ID, terms: acceptedTerms });

    const { result } = renderHook(() => useAcceptOrganizationTerms(), { wrapper });
    await result.current.mutateAsync({ organizationId: ORGANIZATION_ID, documents: SHOWN });

    expect(acceptTermsApi).toHaveBeenCalledWith(ORGANIZATION_ID, { documents: SHOWN }, ORGANIZATION_TERMS_FIELDS);
    expect(queryClient.getQueryData(organizationTermsQueryKey(ORGANIZATION_ID))).toEqual({
      id: ORGANIZATION_ID,
      terms: acceptedTerms,
    });
    // A workspace switched to meanwhile keeps its own prompt
    expect(queryClient.getQueryData(organizationTermsQueryKey(OTHER_ORGANIZATION_ID))).toEqual({
      id: OTHER_ORGANIZATION_ID,
      terms: pendingTerms,
    });
  });

  it('reads the current versions again on a 409, and runs the caller\'s onError', async () => {
    const conflict = Object.assign(new Error('outdated'), { httpCode: 409 });
    acceptTermsApi.mockRejectedValue(conflict);
    const onError = vi.fn();

    const { result } = renderHook(() => useAcceptOrganizationTerms({ onError }), { wrapper });
    await expect(result.current.mutateAsync({ organizationId: ORGANIZATION_ID, documents: SHOWN })).rejects.toBe(conflict);

    await waitFor(() =>
      expect(queryClient.getQueryState(organizationTermsQueryKey(ORGANIZATION_ID))?.isInvalidated).toBe(true),
    );
    expect(queryClient.getQueryState(organizationTermsQueryKey(OTHER_ORGANIZATION_ID))?.isInvalidated).toBe(false);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0]).toBe(conflict);
  });

  it('leaves the cache alone on another refusal', async () => {
    acceptTermsApi.mockRejectedValue(Object.assign(new Error('denied'), { httpCode: 403 }));

    const { result } = renderHook(() => useAcceptOrganizationTerms(), { wrapper });
    await expect(result.current.mutateAsync({ organizationId: ORGANIZATION_ID, documents: SHOWN })).rejects.toThrow('denied');

    expect(queryClient.getQueryState(organizationTermsQueryKey(ORGANIZATION_ID))?.isInvalidated).toBe(false);
    expect(queryClient.getQueryData(organizationTermsQueryKey(ORGANIZATION_ID))).toEqual({
      id: ORGANIZATION_ID,
      terms: pendingTerms,
    });
  });

  it('calls off a reading under way, whose older answer would bring the prompt back', async () => {
    let answerTheReading: (value: unknown) => void = () => undefined;
    void queryClient
      .fetchQuery({
        queryKey: organizationTermsQueryKey(ORGANIZATION_ID),
        queryFn: () => new Promise((resolve) => { answerTheReading = resolve; }),
        staleTime: 0,
      })
      .catch(() => undefined);
    acceptTermsApi.mockResolvedValue({ id: ORGANIZATION_ID, terms: acceptedTerms });

    const { result } = renderHook(() => useAcceptOrganizationTerms(), { wrapper });
    await result.current.mutateAsync({ organizationId: ORGANIZATION_ID, documents: SHOWN });
    answerTheReading({ id: ORGANIZATION_ID, terms: pendingTerms });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(queryClient.getQueryData(organizationTermsQueryKey(ORGANIZATION_ID))).toEqual({
      id: ORGANIZATION_ID,
      terms: acceptedTerms,
    });
  });

  it('still runs a caller-supplied onSuccess', async () => {
    acceptTermsApi.mockResolvedValue({ id: ORGANIZATION_ID, terms: acceptedTerms });
    const onSuccess = vi.fn();

    const { result } = renderHook(() => useAcceptOrganizationTerms({ onSuccess }), { wrapper });
    await result.current.mutateAsync({ organizationId: ORGANIZATION_ID, documents: SHOWN });

    expect(onSuccess).toHaveBeenCalledTimes(1);
  });
});

describe('useUpdateOrganizationTermsExemption', () => {
  it('sends the flag and the trimmed reason, a blank one as none, and caches the answer with its details', async () => {
    const exempted = { ...pendingTerms, promptHidden: true, exemption: { exempt: true, reason: 'MSA-1' } };
    updateTermsExemptionApi.mockResolvedValue({ id: ORGANIZATION_ID, terms: exempted });

    const { result } = renderHook(() => useUpdateOrganizationTermsExemption(), { wrapper });
    await result.current.mutateAsync({ organizationId: ORGANIZATION_ID, exempt: true, reason: '  MSA-1  ' });
    await result.current.mutateAsync({ organizationId: ORGANIZATION_ID, exempt: false, reason: '   ' });

    expect(updateTermsExemptionApi).toHaveBeenNthCalledWith(1, ORGANIZATION_ID, { exempt: true, reason: 'MSA-1' }, ORGANIZATION_TERMS_DETAILS_FIELDS);
    expect(updateTermsExemptionApi).toHaveBeenNthCalledWith(2, ORGANIZATION_ID, { exempt: false, reason: null }, ORGANIZATION_TERMS_DETAILS_FIELDS);
    expect(queryClient.getQueryData(organizationTermsDetailsQueryKey(ORGANIZATION_ID))).toEqual({ id: ORGANIZATION_ID, terms: exempted });
    // The state alone, without the details, is read again rather than given an answer of another shape
    expect(queryClient.getQueryState(organizationTermsQueryKey(ORGANIZATION_ID))?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(organizationTermsQueryKey(OTHER_ORGANIZATION_ID))?.isInvalidated).toBe(false);
  });
});
