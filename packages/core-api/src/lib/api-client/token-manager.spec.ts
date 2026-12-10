import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OAuth2HttpError } from '@badgateway/oauth2-client';
import { AUTH_SESSION_DROPPED_EVENT, AUTH_STORAGE_KEY, AuthSessionDropped, useOAuthStore } from '@skeleton/core-store-oauth';

const getNewToken = vi.fn();

vi.mock('../oauth-client/oauth-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../oauth-client/oauth-client')>()),
  getNewToken: (...args: unknown[]) => getNewToken(...args),
}));

const { TokenManager } = await import('./token-manager');

const THIS_APP = 'oidc-client-public';
const IN_ONE_HOUR = () => Date.now() + 60 * 60 * 1000;
const DUE = () => Date.now() + 30 * 1000;

const jwt = (name: string): string => {
  const encode = (value: string) => btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode('{"alg":"RS256"}')}.${encode(JSON.stringify({ sub: 'user-1', aud: THIS_APP, name }))}.signature`;
};

/** What the token endpoint answers a renewal it refuses, as the OAuth client throws it. */
const refused = (status: number, body: { error: string; error_description?: string }) =>
  Object.assign(
    new OAuth2HttpError(`OAuth2 error ${body.error}`, 'invalid_grant', new Response(null, { status }), body),
    { oauth2Code: body.error },
  );

/** The reasons of the sessions dropped while `run` runs. */
const droppedDuring = async (run: () => Promise<unknown>): Promise<string[]> => {
  const reasons: string[] = [];
  const listener = (event: Event) => reasons.push((event as CustomEvent<AuthSessionDropped>).detail.reason);
  window.addEventListener(AUTH_SESSION_DROPPED_EVENT, listener);
  try {
    await run().catch(() => undefined);
  } finally {
    window.removeEventListener(AUTH_SESSION_DROPPED_EVENT, listener);
  }
  return reasons;
};

/** This tab's copy of the auth state. */
const inThisTab = (accessToken: string, refreshToken: string, accessTokenExpirationDate: number) =>
  useOAuthStore.setState({ accessToken, refreshToken, accessTokenExpirationDate });

/** What another tab wrote in the shared cookie, its storage event not yet seen here. */
const writtenByAnotherTab = (accessToken: string, refreshToken: string, accessTokenExpirationDate: number) => {
  document.cookie = `${AUTH_STORAGE_KEY}=${encodeURIComponent(
    JSON.stringify({ state: { accessToken, refreshToken, accessTokenExpirationDate }, version: 0 }),
  )}`;
};

describe('TokenManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('VITE_OAUTH_CLIENT_ID', THIS_APP);
    localStorage.clear();
  });

  afterEach(() => {
    useOAuthStore.getState().reset();
    document.cookie = `${AUTH_STORAGE_KEY}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/`;
    vi.unstubAllEnvs();
  });

  // The tab that renewed first released the lock before our copy was refreshed
  it('adopts the tokens another tab renewed instead of spending the stale refresh token', async () => {
    inThisTab(jwt('t0'), 'refresh-0', DUE());
    writtenByAnotherTab(jwt('t1'), 'refresh-1', IN_ONE_HOUR());

    const token = await new TokenManager().getValidToken();

    expect(token).toBe(jwt('t1'));
    expect(getNewToken).not.toHaveBeenCalled();
    expect(useOAuthStore.getState().refreshToken).toBe('refresh-1');
  });

  it('renews with the refresh token the cookie holds, not the copy in this tab', async () => {
    inThisTab(jwt('t0'), 'refresh-0', DUE());
    writtenByAnotherTab(jwt('t1'), 'refresh-1', DUE());
    getNewToken.mockResolvedValue({ accessToken: jwt('t2'), refreshToken: 'refresh-2', expiresAt: IN_ONE_HOUR() });

    const token = await new TokenManager().getValidToken();

    expect(getNewToken).toHaveBeenCalledWith('refresh-1');
    expect(token).toBe(jwt('t2'));
  });

  // Spent by another tab between our read and our request: its rotation is in the cookie
  it('stays signed in when the refresh token was spent meanwhile by another tab', async () => {
    inThisTab(jwt('t0'), 'refresh-0', DUE());
    writtenByAnotherTab(jwt('t0'), 'refresh-0', DUE());
    getNewToken.mockImplementation(async () => {
      writtenByAnotherTab(jwt('t1'), 'refresh-1', IN_ONE_HOUR());
      throw refused(400, { error: 'invalid_grant' });
    });

    const token = await new TokenManager().getValidToken();

    expect(token).toBe(jwt('t1'));
    expect(useOAuthStore.getState().refreshToken).toBe('refresh-1');
  });

  it('clears the tokens when the renewal is refused and no other tab renewed', async () => {
    inThisTab(jwt('t0'), 'refresh-0', DUE());
    writtenByAnotherTab(jwt('t0'), 'refresh-0', DUE());
    getNewToken.mockRejectedValue(refused(400, { error: 'invalid_grant' }));

    await expect(new TokenManager().getValidToken()).rejects.toThrow();

    expect(useOAuthStore.getState().accessToken).toBeNull();
  });

  it('announces the dropped session with the refusal', async () => {
    inThisTab(jwt('t0'), 'refresh-0', DUE());
    writtenByAnotherTab(jwt('t0'), 'refresh-0', DUE());
    getNewToken.mockRejectedValue(refused(400, { error: 'access_denied', error_description: 'mfa_enrolment_required' }));

    const reasons = await droppedDuring(() => new TokenManager().getValidToken());

    expect(reasons).toEqual(['renewal_refused:access_denied:mfa_enrolment_required']);
  });

  // A renewal that got no answer, or a 5xx while the API deploys, says nothing about the tokens:
  // clearing them signed every tab out for a network blip
  it.each([
    ['no answer (offline, the API restarting)', () => new TypeError('Failed to fetch')],
    ['a 503 (a deploy)', () => refused(503, { error: 'server_error' })],
    ['a 429', () => refused(429, { error: 'too_many_requests' })],
  ])('keeps the tokens when the renewal fails with %s', async (_, failure) => {
    inThisTab(jwt('t0'), 'refresh-0', DUE());
    writtenByAnotherTab(jwt('t0'), 'refresh-0', DUE());
    getNewToken.mockRejectedValue(failure());

    const reasons = await droppedDuring(async () => {
      await expect(new TokenManager().getValidToken()).rejects.toBeDefined();
    });

    expect(useOAuthStore.getState()).toMatchObject({ accessToken: jwt('t0'), refreshToken: 'refresh-0' });
    expect(document.cookie).toContain('refresh-0');
    expect(reasons).toEqual([]);
  });

  it('renews on the next request after a renewal that got no answer', async () => {
    inThisTab(jwt('t0'), 'refresh-0', DUE());
    writtenByAnotherTab(jwt('t0'), 'refresh-0', DUE());
    getNewToken
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce({ accessToken: jwt('t1'), refreshToken: 'refresh-1', expiresAt: IN_ONE_HOUR() });
    const tokenManager = new TokenManager();

    await expect(tokenManager.getValidToken()).rejects.toThrow('Failed to fetch');
    const token = await tokenManager.getValidToken();

    expect(getNewToken).toHaveBeenNthCalledWith(2, 'refresh-0');
    expect(token).toBe(jwt('t1'));
  });

  it('clears the tokens when there is no refresh token to renew with', async () => {
    inThisTab(jwt('t0'), '', DUE());

    const reasons = await droppedDuring(() => new TokenManager().getValidToken());

    expect(getNewToken).not.toHaveBeenCalled();
    expect(useOAuthStore.getState().accessToken).toBeNull();
    expect(reasons).toEqual(['no_refresh_token']);
  });

  // The server judged the token expired while its stored expiry says valid
  it('renews a token the API refused although its stored expiry says valid', async () => {
    inThisTab(jwt('t0'), 'refresh-0', IN_ONE_HOUR());
    writtenByAnotherTab(jwt('t0'), 'refresh-0', IN_ONE_HOUR());
    getNewToken.mockResolvedValue({ accessToken: jwt('t1'), refreshToken: 'refresh-1', expiresAt: IN_ONE_HOUR() });

    const token = await new TokenManager().getTokenAfterUnauthorized(jwt('t0'));

    expect(getNewToken).toHaveBeenCalledWith('refresh-0');
    expect(token).toBe(jwt('t1'));
  });

  // A request sent before the sign-in completed: the store must not be written (an empty cookie
  // would be taken for the sign-in's own by whatever waits for it)
  it('leaves the store alone on a 401 to a request sent without a token', async () => {
    const reset = vi.spyOn(useOAuthStore.getState(), 'reset');

    await expect(new TokenManager().getTokenAfterUnauthorized('')).rejects.toThrow('No access token available');

    expect(getNewToken).not.toHaveBeenCalled();
    expect(reset).not.toHaveBeenCalled();
    reset.mockRestore();
  });

  it('does not renew a refused token another tab already replaced', async () => {
    inThisTab(jwt('t0'), 'refresh-0', IN_ONE_HOUR());
    writtenByAnotherTab(jwt('t1'), 'refresh-1', IN_ONE_HOUR());

    const token = await new TokenManager().getTokenAfterUnauthorized(jwt('t0'));

    expect(getNewToken).not.toHaveBeenCalled();
    expect(token).toBe(jwt('t1'));
  });
});
