import { beforeEach, describe, expect, it, vi } from 'vitest';

// The client reads its settings and binds `fetch` when the module loads.
const fetchMock = vi.hoisted(() => {
  vi.stubEnv('VITE_API_URL', 'https://api.example.test');
  vi.stubEnv('VITE_OAUTH_CLIENT_ID', 'skeleton-app');
  const mock = vi.fn();
  vi.stubGlobal('fetch', mock);
  return mock;
});

import { getAuthorizationUrl, getTokensFromCodeRedirect, STATE_STORAGE, VERIFIER_STORAGE } from './oauth-client';

const callbackUrl = (state: string) => `${window.location.origin}/login/callback?code=abc&state=${state}`;

describe('oauth-client state', () => {
  beforeEach(() => {
    localStorage.clear();
    fetchMock.mockReset();
  });

  it('sends a fresh random state with each authorization and keeps it', async () => {
    const first = new URL(await getAuthorizationUrl()).searchParams.get('state');
    const stored = localStorage.getItem(STATE_STORAGE);
    const second = new URL(await getAuthorizationUrl()).searchParams.get('state');

    expect(first).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(stored).toBe(first);
    expect(second).not.toBe(first);
    expect(localStorage.getItem(STATE_STORAGE)).toBe(second);
  });

  it('keeps the verifier under its own name and clears the one it had before', async () => {
    localStorage.setItem('auth-store', 'verifier-of-an-older-release');

    await getAuthorizationUrl();

    expect(VERIFIER_STORAGE).toBe('skeleton-oauth-verifier');
    expect(STATE_STORAGE).toBe('skeleton-oauth-state');
    expect(localStorage.getItem(VERIFIER_STORAGE)).toMatch(/.{43,}/);
    expect(localStorage.getItem('auth-store')).toBeNull();
  });

  it('exchanges the code when the callback carries the stored state', async () => {
    const state = new URL(await getAuthorizationUrl()).searchParams.get('state') as string;
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ access_token: 'at', refresh_token: 'rt', expires_in: 300 }), {
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const tokens = await getTokensFromCodeRedirect(callbackUrl(state));

    expect(tokens.accessToken).toBe('at');
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('forgets the state and the verifier once the code is exchanged, so the callback cannot be replayed', async () => {
    const state = new URL(await getAuthorizationUrl()).searchParams.get('state') as string;
    fetchMock.mockImplementation(async () =>
      new Response(JSON.stringify({ access_token: 'at', refresh_token: 'rt', expires_in: 300 }), {
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    await getTokensFromCodeRedirect(callbackUrl(state));

    expect(localStorage.getItem(STATE_STORAGE)).toBeNull();
    expect(localStorage.getItem(VERIFIER_STORAGE)).toBeNull();
    await expect(getTokensFromCodeRedirect(callbackUrl(state))).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('keeps them after a failed exchange, for the retry to replace', async () => {
    const state = new URL(await getAuthorizationUrl()).searchParams.get('state') as string;
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: 'invalid_grant' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    await expect(getTokensFromCodeRedirect(callbackUrl(state))).rejects.toThrow();

    expect(localStorage.getItem(STATE_STORAGE)).toBe(state);
  });

  it('refuses a callback with another state, without exchanging the code or quoting the state', async () => {
    const state = new URL(await getAuthorizationUrl()).searchParams.get('state') as string;

    const exchange = getTokensFromCodeRedirect(callbackUrl('forged'));

    await expect(exchange).rejects.toThrow(/does not match/);
    await expect(exchange).rejects.not.toThrow(state);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses a callback when no state was stored', async () => {
    await getAuthorizationUrl();
    localStorage.removeItem(STATE_STORAGE);

    await expect(getTokensFromCodeRedirect(callbackUrl('state'))).rejects.toThrow(/does not match/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
