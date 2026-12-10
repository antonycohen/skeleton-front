import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { PropsWithChildren } from 'react';
import { mockUser } from '@skeleton/core-api-models';

const mutate = vi.fn();
let deleteOptions: { onSuccess?: (schedule: { deleteAt: string }) => void; onError?: () => void } | undefined;

vi.mock('@skeleton/core-api', () => ({
  useDeleteUser: (options: typeof deleteOptions) => {
    deleteOptions = options;
    return { mutate, isPending: false };
  },
  useUpdateUser: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@skeleton/web-form', () => ({ handleApiError: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const { act } = await import('react');
const { toast } = await import('sonner');
const { useAccountProfileForm } = await import('./use-account-profile-form');

const PathProbe = () => {
  const location = useLocation();
  return (
    <>
      <p data-testid="pathname">{location.pathname}</p>
      <p data-testid="state">{JSON.stringify(location.state)}</p>
    </>
  );
};
const pathname = () => screen.getByTestId('pathname').textContent;
const navigationState = () => screen.getByTestId('state').textContent;
const wrapper = ({ children }: PropsWithChildren) => (
  <MemoryRouter initialEntries={['/account']}>
    {children}
    <Routes>
      <Route path="*" element={<PathProbe />} />
    </Routes>
  </MemoryRouter>
);

beforeEach(() => {
  vi.clearAllMocks();
  deleteOptions = undefined;
});

describe('useAccountProfileForm, deleting the account', () => {
  it('schedules the deletion, keeps the date the API answered, and signs this browser out when asked', () => {
    const { result } = renderHook(() => useAccountProfileForm(mockUser), { wrapper });

    act(() => result.current.handleDeleteAccount());
    expect(mutate).toHaveBeenCalledWith({ userId: mockUser.id });
    expect(result.current.scheduledDeleteAt).toBeNull();

    act(() => deleteOptions?.onSuccess?.({ deleteAt: '2026-12-10T14:05:00Z' }));
    expect(result.current.scheduledDeleteAt).toBe('2026-12-10T14:05:00Z');
    // No more "Account deleted successfully": the account is not deleted yet
    expect(toast.success).not.toHaveBeenCalled();

    act(() => result.current.signOutAfterDeletion());
    expect(pathname()).toBe('/logout');
    // The API already ended this sign-in with the others: `/logout` must not end it again
    expect(navigationState()).toBe('{"sessionEnded":true}');
  });

  it('says so when the API refused, and stays signed in', () => {
    const { result } = renderHook(() => useAccountProfileForm(mockUser), { wrapper });

    act(() => result.current.handleDeleteAccount());
    act(() => deleteOptions?.onError?.());

    expect(toast.error).toHaveBeenCalledWith('Could not delete your account. Please try again.');
    expect(result.current.scheduledDeleteAt).toBeNull();
    expect(pathname()).toBe('/account');
  });
});
