import { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const createScimTokenApi = vi.fn();

vi.mock('../../api', () => ({
  skeletonApi: {
    scim: {
      createScimToken: (...args: unknown[]) => createScimTokenApi(...args),
    },
  },
}));

const { useCreateScimToken } = await import('./use-create-scim-token');

const ORGANIZATION_ID = 'b7d1f3c2-0000-4000-8000-000000000001';
const OTHER_ORGANIZATION_ID = 'b7d1f3c2-0000-4000-8000-000000000002';
const SECRET = 'skeleton_scim_t1_s3cr3t-value';
const TOKENS_KEY = ['scim', ORGANIZATION_ID, 'tokens', { offset: 0, limit: 2 }];

let queryClient: QueryClient;

const renderCreate = (options?: Parameters<typeof useCreateScimToken>[0]) => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(() => useCreateScimToken(options), { wrapper });
};

const cachedValues = () =>
  JSON.stringify([
    queryClient.getQueryCache().getAll().map((query) => query.state.data),
    queryClient.getMutationCache().getAll().map((mutation) => mutation.state),
  ]);

beforeEach(() => {
  vi.clearAllMocks();
  queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  createScimTokenApi.mockResolvedValue({
    id: 't1',
    createdAt: '2026-09-25T10:00:00Z',
    unused: false,
    token: SECRET,
  });
});

describe('useCreateScimToken', () => {
  it('posts for the workspace and hands the value to the caller', async () => {
    const onSuccess = vi.fn();

    const { result } = renderCreate({ onSuccess });
    const created = await result.current.mutateAsync({ organizationId: ORGANIZATION_ID });

    expect(createScimTokenApi).toHaveBeenCalledWith(ORGANIZATION_ID);
    expect(created.token).toBe(SECRET);
    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(onSuccess.mock.calls[0][0].token).toBe(SECRET);
  });

  // The list refetches the new row without its value: the answer is never written into it.
  it('invalidates the token list of this workspace only, and writes nothing into it', async () => {
    queryClient.setQueryData(TOKENS_KEY, { data: [] });
    queryClient.setQueryData(['scim', ORGANIZATION_ID, 'settings', {}], { enabled: true });
    queryClient.setQueryData(['scim', OTHER_ORGANIZATION_ID, 'settings', {}], { enabled: true });

    const { result } = renderCreate();
    await result.current.mutateAsync({ organizationId: ORGANIZATION_ID });

    await waitFor(() => expect(queryClient.getQueryState(TOKENS_KEY)?.isInvalidated).toBe(true));
    // A new token changes nothing of the settings
    expect(
      queryClient.getQueryState(['scim', ORGANIZATION_ID, 'settings', {}])?.isInvalidated,
    ).toBe(false);
    expect(queryClient.getQueryData(TOKENS_KEY)).toEqual({ data: [] });
    expect(
      queryClient.getQueryState(['scim', OTHER_ORGANIZATION_ID, 'settings', {}])?.isInvalidated,
    ).toBe(false);
  });

  it('leaves no trace of the value in any cache once reset', async () => {
    const { result, unmount } = renderCreate();
    await result.current.mutateAsync({ organizationId: ORGANIZATION_ID });

    result.current.reset();
    unmount();

    await waitFor(() => expect(queryClient.getMutationCache().getAll()).toHaveLength(0));
    expect(cachedValues()).not.toContain(SECRET);
  });

  it('does not let a caller keep the mutation around longer', async () => {
    const { result, unmount } = renderCreate({
      // A caller asking for the default 5 minutes back is overruled by the hook.
      ...({ gcTime: 300_000 } as object),
    });
    await result.current.mutateAsync({ organizationId: ORGANIZATION_ID });

    unmount();

    await waitFor(() => expect(queryClient.getMutationCache().getAll()).toHaveLength(0));
  });

  it('invalidates nothing when two tokens exist already', async () => {
    const refusal = Object.assign(new Error('Two SCIM tokens exist already: revoke one first'), {
      httpCode: 409,
      errorCode: 5702,
    });
    createScimTokenApi.mockRejectedValue(refusal);
    queryClient.setQueryData(TOKENS_KEY, { data: [] });
    const onError = vi.fn();

    const { result } = renderCreate({ onError });
    await expect(
      result.current.mutateAsync({ organizationId: ORGANIZATION_ID }),
    ).rejects.toBe(refusal);

    expect(onError.mock.calls[0][0]).toBe(refusal);
    expect(queryClient.getQueryState(TOKENS_KEY)?.isInvalidated).toBe(false);
  });
});
