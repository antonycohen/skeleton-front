import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
// Type only, erased: the page itself is imported below, once the mocks are in place
import type { LogoutNavigationState } from './logout-page';
// Static on purpose (see oauth-callback-page.spec.tsx): the real store holds the token.
import { useOAuthStore } from '@skeleton/core-store-oauth';

const endCurrentSession = vi.fn();
const goToPortalLogout = vi.fn();

vi.mock('@skeleton/core-api', () => ({
  skeletonApi: { users: { endCurrentSession: (...args: unknown[]) => endCurrentSession(...args) } },
}));
vi.mock('./portal-logout', () => ({ goToPortalLogout: () => goToPortalLogout() }));

const { LogoutPage, END_SESSION_TIMEOUT_MS } = await import('./logout-page');

const renderPage = (state?: LogoutNavigationState) =>
  render(
    <MemoryRouter initialEntries={[{ pathname: '/logout', state }]}>
      <LogoutPage />
    </MemoryRouter>,
  );

const USER_ID = '160a3b22-70ed-4693-a6bf-5a7fe4058667';
/** The page reads the user from the token's `sub`: a JWT-shaped token, unsigned (nothing checks it here). */
const TOKEN = `header.${btoa(JSON.stringify({ sub: USER_ID }))}.signature`;

describe('LogoutPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useOAuthStore.getState().reset();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  // The token must stop working on the API, not only be forgotten by the browser
  it('ends the session on the API, then goes to the portal logout', async () => {
    useOAuthStore.setState({ accessToken: TOKEN, refreshToken: 'refresh' });
    endCurrentSession.mockResolvedValue(undefined);

    renderPage();

    await waitFor(() => expect(goToPortalLogout).toHaveBeenCalledTimes(1));
    expect(endCurrentSession).toHaveBeenCalledWith(USER_ID, { timeout: END_SESSION_TIMEOUT_MS });
  });

  it('still goes to the portal logout when the API call fails', async () => {
    useOAuthStore.setState({ accessToken: TOKEN, refreshToken: 'refresh' });
    endCurrentSession.mockRejectedValue(new Error('network down'));

    renderPage();

    await waitFor(() => expect(goToPortalLogout).toHaveBeenCalledTimes(1));
  });

  // A token refresh run by the client before the request is not bounded by the axios timeout
  it('goes to the portal logout once the timeout passes, even if the call never settles', async () => {
    vi.useFakeTimers();
    try {
      useOAuthStore.setState({ accessToken: TOKEN, refreshToken: 'refresh' });
      endCurrentSession.mockReturnValue(new Promise(() => undefined));

      renderPage();
      await vi.advanceTimersByTimeAsync(END_SESSION_TIMEOUT_MS - 1);
      expect(goToPortalLogout).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);

      expect(goToPortalLogout).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('goes straight to the portal logout without a token', async () => {
    renderPage();

    await waitFor(() => expect(goToPortalLogout).toHaveBeenCalledTimes(1));
    expect(endCurrentSession).not.toHaveBeenCalled();
  });

  // Sign out of all devices already ended it: a call with the revoked token would get a 401, and its
  // refused renewal would report the sign-out as a dropped session
  it('goes straight to the portal logout when the session has already ended on the API', async () => {
    useOAuthStore.setState({ accessToken: TOKEN, refreshToken: 'refresh' });

    renderPage({ sessionEnded: true });

    await waitFor(() => expect(goToPortalLogout).toHaveBeenCalledTimes(1));
    expect(endCurrentSession).not.toHaveBeenCalled();
  });
});
