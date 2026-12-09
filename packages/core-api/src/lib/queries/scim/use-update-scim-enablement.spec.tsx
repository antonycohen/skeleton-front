import { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const enableScimApi = vi.fn();
const disableScimApi = vi.fn();

vi.mock('../../api', () => ({
  skeletonApi: {
    scim: {
      enableScim: (...args: unknown[]) => enableScimApi(...args),
      disableScim: (...args: unknown[]) => disableScimApi(...args),
    },
  },
}));

const { useUpdateScimEnablement } = await import('./use-update-scim-enablement');

const ORGANIZATION_ID = 'b7d1f3c2-0000-4000-8000-000000000001';
const OTHER_ORGANIZATION_ID = 'b7d1f3c2-0000-4000-8000-000000000002';
const SETTINGS_KEY = ['scim', ORGANIZATION_ID, 'settings', { enabled: null }];
const TOKENS_KEY = ['scim', ORGANIZATION_ID, 'tokens', { offset: 0, limit: 2 }];

let queryClient: QueryClient;

const renderUpdate = (options?: Parameters<typeof useUpdateScimEnablement>[0]) => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(() => useUpdateScimEnablement(options), { wrapper });
};

beforeEach(() => {
  vi.clearAllMocks();
  queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
});

describe('useUpdateScimEnablement', () => {
  it('posts to switch provisioning on', async () => {
    enableScimApi.mockResolvedValue({ id: ORGANIZATION_ID, enabled: true });

    const { result } = renderUpdate();
    const settings = await result.current.mutateAsync({
      organizationId: ORGANIZATION_ID,
      enabled: true,
    });

    expect(enableScimApi).toHaveBeenCalledWith(ORGANIZATION_ID);
    expect(disableScimApi).not.toHaveBeenCalled();
    expect(settings).toEqual({ id: ORGANIZATION_ID, enabled: true });
  });

  it('deletes the enablement to switch it off', async () => {
    disableScimApi.mockResolvedValue({ id: ORGANIZATION_ID, enabled: false });

    const { result } = renderUpdate();
    await result.current.mutateAsync({ organizationId: ORGANIZATION_ID, enabled: false });

    expect(disableScimApi).toHaveBeenCalledWith(ORGANIZATION_ID);
    expect(enableScimApi).not.toHaveBeenCalled();
  });

  it("refreshes the organization, whose scimStatus every member's card reads", async () => {
    disableScimApi.mockResolvedValue({ id: ORGANIZATION_ID, enabled: false });
    const organizationKey = ['organization', ORGANIZATION_ID, { fields: 'id,scim_status' }];
    queryClient.setQueryData(organizationKey, { id: ORGANIZATION_ID, scimStatus: 'enabled' });
    queryClient.setQueryData(['organizations', {}], { data: [] });

    const { result } = renderUpdate();
    await result.current.mutateAsync({ organizationId: ORGANIZATION_ID, enabled: false });

    await waitFor(() => expect(queryClient.getQueryState(organizationKey)?.isInvalidated).toBe(true));
    expect(queryClient.getQueryState(['organizations', {}])?.isInvalidated).toBe(true);
  });

  it('invalidates the settings of this workspace only, not its tokens', async () => {
    enableScimApi.mockResolvedValue({ id: ORGANIZATION_ID, enabled: true });
    queryClient.setQueryData(SETTINGS_KEY, { enabled: false });
    queryClient.setQueryData(TOKENS_KEY, { data: [] });
    queryClient.setQueryData(['scim', OTHER_ORGANIZATION_ID, 'settings', {}], { enabled: false });

    const { result } = renderUpdate();
    await result.current.mutateAsync({ organizationId: ORGANIZATION_ID, enabled: true });

    await waitFor(() => expect(queryClient.getQueryState(SETTINGS_KEY)?.isInvalidated).toBe(true));
    // The switch leaves the tokens as they are
    expect(queryClient.getQueryState(TOKENS_KEY)?.isInvalidated).toBe(false);
    expect(
      queryClient.getQueryState(['scim', OTHER_ORGANIZATION_ID, 'settings', {}])?.isInvalidated,
    ).toBe(false);
  });

  it('invalidates nothing and surfaces the API message while a prerequisite is unmet', async () => {
    const refusal = Object.assign(
      new Error('SCIM provisioning cannot be switched on yet: verify a domain'),
      { httpCode: 409, errorCode: 5701 },
    );
    enableScimApi.mockRejectedValue(refusal);
    queryClient.setQueryData(SETTINGS_KEY, { enabled: false });
    const onError = vi.fn();

    const { result } = renderUpdate({ onError });
    await expect(
      result.current.mutateAsync({ organizationId: ORGANIZATION_ID, enabled: true }),
    ).rejects.toBe(refusal);

    expect(onError.mock.calls[0][0]).toBe(refusal);
    expect(queryClient.getQueryState(SETTINGS_KEY)?.isInvalidated).toBe(false);
  });

  it('still runs a caller-supplied onSuccess', async () => {
    const onSuccess = vi.fn();
    enableScimApi.mockResolvedValue({ id: ORGANIZATION_ID, enabled: true });

    const { result } = renderUpdate({ onSuccess });
    await result.current.mutateAsync({ organizationId: ORGANIZATION_ID, enabled: true });

    expect(onSuccess).toHaveBeenCalledTimes(1);
  });
});
