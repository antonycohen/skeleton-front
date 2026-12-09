import { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const updateApi = vi.fn();
const deleteApi = vi.fn();

vi.mock('../../api', () => ({
  skeletonApi: {
    scim: {
      updateScimGroupMapping: (...args: unknown[]) => updateApi(...args),
      deleteScimGroupMapping: (...args: unknown[]) => deleteApi(...args),
    },
  },
}));

const { useUpdateScimGroupMapping } = await import('./use-update-scim-group-mapping');

const ORGANIZATION_ID = 'b7d1f3c2-0000-4000-8000-000000000001';
const GROUP_ID = 'c1c1c1c1-0000-4000-8000-000000000001';
const MAPPINGS_KEY = ['scim', ORGANIZATION_ID, 'group-mappings'];
const TOKENS_KEY = ['scim', ORGANIZATION_ID, 'tokens', { offset: 0, limit: 2 }];
const MEMBERS_KEY = ['organization-members', ORGANIZATION_ID, { offset: 0, limit: 20 }];
const OTHER_MEMBERS_KEY = ['organization-members', 'other-workspace', { offset: 0, limit: 20 }];

let queryClient: QueryClient;

const renderUpdate = () => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(() => useUpdateScimGroupMapping(), { wrapper });
};

beforeEach(() => {
  vi.clearAllMocks();
  queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  for (const key of [MAPPINGS_KEY, TOKENS_KEY, MEMBERS_KEY, OTHER_MEMBERS_KEY]) {
    queryClient.setQueryData(key, []);
  }
});

describe('useUpdateScimGroupMapping', () => {
  it('maps a group to a role, and refreshes the mappings and the members of the workspace', async () => {
    updateApi.mockResolvedValue({ groupId: GROUP_ID, role: 'editor' });

    const { result } = renderUpdate();
    await result.current.mutateAsync({
      organizationId: ORGANIZATION_ID,
      groupId: GROUP_ID,
      role: 'editor',
    });

    expect(updateApi).toHaveBeenCalledWith(ORGANIZATION_ID, GROUP_ID, { role: 'editor' });
    expect(deleteApi).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(queryClient.getQueryState(MAPPINGS_KEY)?.isInvalidated).toBe(true),
    );
    expect(queryClient.getQueryState(MEMBERS_KEY)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(TOKENS_KEY)?.isInvalidated).toBe(false);
    expect(queryClient.getQueryState(OTHER_MEMBERS_KEY)?.isInvalidated).toBe(false);
  });

  it('sends the admin confirmation along', async () => {
    updateApi.mockResolvedValue({ groupId: GROUP_ID, role: 'admin' });

    const { result } = renderUpdate();
    await result.current.mutateAsync({
      organizationId: ORGANIZATION_ID,
      groupId: GROUP_ID,
      role: 'admin',
      confirmAdmin: true,
    });

    expect(updateApi).toHaveBeenCalledWith(ORGANIZATION_ID, GROUP_ID, {
      role: 'admin',
      confirmAdmin: true,
    });
  });

  it('deletes the mapping when the group maps to nothing', async () => {
    deleteApi.mockResolvedValue(undefined);

    const { result } = renderUpdate();
    await result.current.mutateAsync({
      organizationId: ORGANIZATION_ID,
      groupId: GROUP_ID,
      role: null,
    });

    expect(deleteApi).toHaveBeenCalledWith(ORGANIZATION_ID, GROUP_ID);
    expect(updateApi).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(queryClient.getQueryState(MEMBERS_KEY)?.isInvalidated).toBe(true),
    );
  });

  it('refreshes nothing when the API refuses the change', async () => {
    updateApi.mockRejectedValue(
      Object.assign(new Error('No admin would be left'), { httpCode: 409, errorCode: 5704 }),
    );

    const { result } = renderUpdate();
    await expect(
      result.current.mutateAsync({
        organizationId: ORGANIZATION_ID,
        groupId: GROUP_ID,
        role: 'viewer',
      }),
    ).rejects.toThrow('No admin would be left');

    expect(queryClient.getQueryState(MAPPINGS_KEY)?.isInvalidated).toBe(false);
    expect(queryClient.getQueryState(MEMBERS_KEY)?.isInvalidated).toBe(false);
  });
});
