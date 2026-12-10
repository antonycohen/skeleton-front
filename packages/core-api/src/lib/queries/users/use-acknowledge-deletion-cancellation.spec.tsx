import { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const acknowledgeApi = vi.fn();

vi.mock('../../api', () => ({
  skeletonApi: {
    users: {
      acknowledgeDeletionCancellation: (...args: unknown[]) => acknowledgeApi(...args),
    },
  },
}));

const { useAcknowledgeDeletionCancellation } = await import('./use-acknowledge-deletion-cancellation');

const USER_ID = 'a2c8e4a0-0000-4000-8000-000000000001';
const STAMP_KEY = [USER_ID, { id: null, deletionCancelledAt: null }];

let queryClient: QueryClient;

const renderAcknowledge = (options?: Parameters<typeof useAcknowledgeDeletionCancellation>[0]) => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(() => useAcknowledgeDeletionCancellation(options), { wrapper });
};

beforeEach(() => {
  vi.clearAllMocks();
  queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false }, mutations: { retry: false } },
  });
});

describe('useAcknowledgeDeletionCancellation', () => {
  it('tells the API, then clears the stamp from the cached user so that no remount says it again', async () => {
    acknowledgeApi.mockResolvedValue(undefined);
    queryClient.setQueryData(STAMP_KEY, { id: USER_ID, deletionCancelledAt: '2026-11-26T09:00:00Z' });
    queryClient.setQueryData([USER_ID, { id: null, email: null }], { id: USER_ID, email: 'monica@raviga.test' });

    const { result } = renderAcknowledge();
    await result.current.mutateAsync({ userId: USER_ID });

    expect(acknowledgeApi).toHaveBeenCalledWith(USER_ID);
    expect(queryClient.getQueryData(STAMP_KEY)).toEqual({ id: USER_ID, deletionCancelledAt: null });
    // Another read of the same user is left as it was
    expect(queryClient.getQueryData([USER_ID, { id: null, email: null }])).toEqual({ id: USER_ID, email: 'monica@raviga.test' });
  });

  it('keeps the cached stamp when the API refused, and still runs the caller callbacks', async () => {
    const onSuccess = vi.fn();
    acknowledgeApi.mockRejectedValue(new Error('down'));
    queryClient.setQueryData(STAMP_KEY, { id: USER_ID, deletionCancelledAt: '2026-11-26T09:00:00Z' });

    const { result } = renderAcknowledge({ onSuccess });
    await expect(result.current.mutateAsync({ userId: USER_ID })).rejects.toThrow('down');
    expect(queryClient.getQueryData(STAMP_KEY)).toEqual({ id: USER_ID, deletionCancelledAt: '2026-11-26T09:00:00Z' });
    expect(onSuccess).not.toHaveBeenCalled();

    acknowledgeApi.mockResolvedValue(undefined);
    await result.current.mutateAsync({ userId: USER_ID });
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });
});
