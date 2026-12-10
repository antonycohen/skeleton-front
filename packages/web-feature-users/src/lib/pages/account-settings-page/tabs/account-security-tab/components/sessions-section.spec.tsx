import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const mutate = vi.fn();
let capturedOnSuccess: (() => void) | undefined;

vi.mock('@skeleton/core-api', () => ({
  useEndAllSessions: (options?: { onSuccess?: () => void }) => {
    capturedOnSuccess = options?.onSuccess;
    return { mutate, isPending: false };
  },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@skeleton/core-store-oauth', () => ({ useUserIdFromToken: () => 'user-1' }));

const { act } = await import('react');
const { SessionsSection } = await import('./sessions-section');

/** Stands in for the logout page, showing the navigation state it was given. */
const LogoutProbe = () => <div>logout page {JSON.stringify(useLocation().state)}</div>;

const renderSection = () =>
  render(
    <MemoryRouter initialEntries={['/account']}>
      <Routes>
        <Route path="/account" element={<SessionsSection />} />
        <Route path="/logout" element={<LogoutProbe />} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.clearAllMocks();
});

describe('SessionsSection', () => {
  it('signs out of every device only once confirmed, then signs this browser out', () => {
    renderSection();

    fireEvent.click(screen.getByRole('button', { name: 'Sign out of all devices' }));
    expect(mutate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Sign out everywhere' }));

    expect(mutate).toHaveBeenCalledTimes(1);
    expect(mutate).toHaveBeenCalledWith('user-1');
    act(() => capturedOnSuccess?.());
    // Told that this session has ended too, so the logout page does not try to end it again
    expect(screen.getByText('logout page {"sessionEnded":true}')).toBeTruthy();
  });

  it('cancels without signing anyone out', () => {
    renderSection();

    fireEvent.click(screen.getByRole('button', { name: 'Sign out of all devices' }));
    fireEvent.click(screen.getByText('Cancel'));

    expect(mutate).not.toHaveBeenCalled();
  });
});
