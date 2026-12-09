import { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const getAdminEmailsApi = vi.fn();
const getAdminEmailPreviewApi = vi.fn();

vi.mock('../../api', () => ({
  skeletonApi: {
    adminEmails: {
      getAdminEmails: (...args: unknown[]) => getAdminEmailsApi(...args),
      getAdminEmailPreview: (...args: unknown[]) =>
        getAdminEmailPreviewApi(...args),
    },
  },
}));

const { useGetAdminEmails } = await import('./use-get-admin-emails');
const { useGetAdminEmailPreview } =
  await import('./use-get-admin-email-preview');
const { adminEmailsQueryKeys } = await import('./admin-emails-query-keys');

let queryClient: QueryClient;

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

beforeEach(() => {
  vi.clearAllMocks();
  queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
});

describe('adminEmailsQueryKeys', () => {
  it('keys the list once, and each preview by its template', () => {
    expect(adminEmailsQueryKeys.emails()).toEqual(['admin-emails']);
    expect(adminEmailsQueryKeys.emailPreview('password-reset')).toEqual([
      'admin-email-preview',
      'password-reset',
    ]);
  });
});

describe('useGetAdminEmails', () => {
  it('reads the e-mails and keeps them under the list key', async () => {
    getAdminEmailsApi.mockResolvedValue([{ templateName: 'password-reset' }]);

    const { result } = renderHook(() => useGetAdminEmails(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(queryClient.getQueryData(['admin-emails'])).toEqual([
      { templateName: 'password-reset' },
    ]);
  });
});

describe('useGetAdminEmailPreview', () => {
  it("reads the template's preview and keeps it under its name", async () => {
    getAdminEmailPreviewApi.mockResolvedValue({
      templateName: 'organization-invitation',
      source: 'brevo',
    });

    const { result } = renderHook(
      () => useGetAdminEmailPreview('organization-invitation'),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getAdminEmailPreviewApi).toHaveBeenCalledWith('organization-invitation');
    expect(
      queryClient.getQueryData(['admin-email-preview', 'organization-invitation']),
    ).toEqual({ templateName: 'organization-invitation', source: 'brevo' });
  });

  it('asks for nothing while disabled', () => {
    renderHook(() => useGetAdminEmailPreview('', { enabled: false }), {
      wrapper,
    });

    expect(getAdminEmailPreviewApi).not.toHaveBeenCalled();
  });
});
