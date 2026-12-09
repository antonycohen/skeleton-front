import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { skeletonApi } from '@skeleton/core-api';
import { useUserIdFromToken } from '@skeleton/core-store-oauth';
import { goToPortalLogout } from './portal-logout';

/** How long the sign-out waits for the API before leaving anyway: the portal logout must never hang. */
export const END_SESSION_TIMEOUT_MS = 3000;

/**
 * Navigation state of `/logout`. `sessionEnded`: the API has already ended this sign-in (sign out
 * of all devices), so there is nothing left to end. Calling it anyway with the revoked token gets
 * a 401, whose refused renewal would report the sign-out as a session the app dropped on its own.
 */
export type LogoutNavigationState = { sessionEnded?: boolean };

/**
 * First step of the sign-out. Ends this sign-in on the API first: the authorization behind the
 * token is deleted, so the access token and the refresh token stop working at once instead of at
 * their expiry, and a copy of the token taken before the sign-out is worthless. The person's
 * other devices are untouched. Then the portal's `/logout` ends its session and comes back to
 * `/logout/callback`, which clears this app's stores.
 *
 * Best effort: a failure (network, a token the API already refuses) or a slow answer never keeps
 * the person here.
 */
export function LogoutPage() {
  const hasRedirected = useRef(false);
  const userId = useUserIdFromToken();
  const sessionEnded = (useLocation().state as LogoutNavigationState | null)?.sessionEnded === true;

  useEffect(() => {
    if (hasRedirected.current) return;
    hasRedirected.current = true;

    // No token, none naming its user, or a sign-in the API already ended: nothing to end there
    if (!userId || sessionEnded) {
      goToPortalLogout();
      return;
    }
    // The axios timeout only bounds the request: a token refresh the client runs before sending it,
    // or on a 401, is not covered. So the whole call races a timer of its own.
    const giveUp = new Promise<void>((resolve) => setTimeout(resolve, END_SESSION_TIMEOUT_MS));
    Promise.race([skeletonApi.users.endCurrentSession(userId, { timeout: END_SESSION_TIMEOUT_MS }), giveUp])
      .catch((error: unknown) => console.warn('Ending the session on the API failed', error))
      .finally(goToPortalLogout);
  }, [userId, sessionEnded]);

  return null;
}

export default LogoutPage;
