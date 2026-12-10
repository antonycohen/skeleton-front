import { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const revokeScimTokenApi = vi.fn();

vi.mock('../../api', () => ({
  skeletonApi: {
    scim: {
      revokeScimToken: (...args: unknown[]) => revokeScimTokenApi(...args),
    },
  },
}));

const { useRevokeScimToken } = await import('./use-revoke-scim-token');

const ORGANIZATION_ID = 'b7d1f3c2-0000-4000-8000-000000000001';
const TOKEN_ID = 'a1a1a1a1-0000-4000-8000-000000000001';
const TOKENS_KEY = ['scim', ORGANIZATION_ID, 'tokens', { offset: 0, limit: 2 }];

let queryClient: QueryClient;

const renderRevoke = (options?: Parameters<typeof useRevokeScimToken>[0]) => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(() => useRevokeScimToken(options), { wrapper });
};

beforeEach(() => {
  vi.clearAllMocks();
  queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  queryClient.setQueryData(TOKENS_KEY, { data: [{ id: TOKEN_ID }] });
});

describe('useRevokeScimToken', () => {
  it('deletes the token and invalidates the list, not the settings', async () => {
    revokeScimTokenApi.mockResolvedValue(undefined);
    queryClient.setQueryData(TOKENS_KEY, { data: [] });
    queryClient.setQueryData(['scim', ORGANIZATION_ID, 'settings', {}], { enabled: true });

    const { result } = renderRevoke();
    await result.current.mutateAsync({ organizationId: ORGANIZATION_ID, tokenId: TOKEN_ID });

    expect(revokeScimTokenApi).toHaveBeenCalledWith(ORGANIZATION_ID, TOKEN_ID);
    await waitFor(() =>
      expect(queryClient.getQueryState(TOKENS_KEY)?.isInvalidated).toBe(true),
    );
    expect(
      queryClient.getQueryState(['scim', ORGANIZATION_ID, 'settings', {}])?.isInvalidated,
    ).toBe(false);
  });

  // Revoked meanwhile from another tab: the list is stale, and the caller still hears the 404.
  it('refreshes the list when the token was already revoked', async () => {
    const gone = Object.assign(new Error('SCIM token not found'), { httpCode: 404 });
    revokeScimTokenApi.mockRejectedValue(gone);
    const onError = vi.fn();

    const { result } = renderRevoke({ onError });
    await expect(
      result.current.mutateAsync({ organizationId: ORGANIZATION_ID, tokenId: TOKEN_ID }),
    ).rejects.toBe(gone);

    expect(onError.mock.calls[0][0]).toBe(gone);
    await waitFor(() =>
      expect(queryClient.getQueryState(TOKENS_KEY)?.isInvalidated).toBe(true),
    );
  });

  it('invalidates nothing on another refusal', async () => {
    const refused = Object.assign(new Error('Forbidden'), { httpCode: 403 });
    revokeScimTokenApi.mockRejectedValue(refused);

    const { result } = renderRevoke();
    await expect(
      result.current.mutateAsync({ organizationId: ORGANIZATION_ID, tokenId: TOKEN_ID }),
    ).rejects.toBe(refused);

    expect(queryClient.getQueryState(TOKENS_KEY)?.isInvalidated).toBe(false);
  });
});
