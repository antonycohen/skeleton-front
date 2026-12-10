// Auth state and actions for managing user authentication
export type OAuthState = {
  accessToken: string | null;
  refreshToken: string | null;
  accessTokenExpirationDate: number | null;
};

export type OAuthActions = {
  setAuth: (authResponse: OAuthState) => void;
  /**
   * Drops the tokens. `reason` is given when the app drops them on its own (a refused renewal, a
   * token the API keeps refusing), never for a sign-out the person asked for: the store then
   * announces it with {@link AUTH_SESSION_DROPPED_EVENT}, if it held a token.
   */
  reset: (reason?: string) => void;
};

/** Window event announcing a session the app dropped without being asked; `detail` is {@link AuthSessionDropped}. */
export const AUTH_SESSION_DROPPED_EVENT = 'skeleton:auth-session-dropped';

export type AuthSessionDropped = { reason: string };
