import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, AxiosInstance, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { OAuth2HttpError } from '@badgateway/oauth2-client';
import { useOAuthStore } from '@skeleton/core-store-oauth';

const getNewToken = vi.fn();

vi.mock('../oauth-client/oauth-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../oauth-client/oauth-client')>()),
  getNewToken: (...args: unknown[]) => getNewToken(...args),
}));

const openWorkspace = vi.hoisted(() => ({ workspaceId: null as string | null }));

vi.mock('@skeleton/core-store-workspace', () => ({
  useWorkspaceStore: { getState: () => openWorkspace },
}));

const { ApiClient } = await import('./api-client');

const IN_ONE_HOUR = () => Date.now() + 60 * 60 * 1000;

/** What the token endpoint answers a renewal it refuses, as the OAuth client throws it. */
const refused = (status: number, body: { error: string; error_description?: string }) =>
  Object.assign(
    new OAuth2HttpError(`OAuth2 error ${body.error}`, 'invalid_grant', new Response(null, { status }), body),
    { oauth2Code: body.error },
  );

/** A stubbed transport answering each request in turn with the given statuses, recording what it saw. */
const stubTransport = (client: InstanceType<typeof ApiClient>, statuses: number[]) => {
  const calls: InternalAxiosRequestConfig[] = [];
  const axiosInstance = (client as unknown as { axiosInstance: AxiosInstance }).axiosInstance;
  axiosInstance.defaults.adapter = async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
    calls.push(config);
    const status = statuses[Math.min(calls.length, statuses.length) - 1];
    const response: AxiosResponse = {
      data: status === 200 ? [] : { error: 'invalid_token' },
      status,
      statusText: '',
      headers: {},
      config,
    };
    if (status >= 400) {
      throw new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, null, response);
    }
    return response;
  };
  return calls;
};

describe('ApiClient on a 401', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    useOAuthStore.getState().setAuth({
      accessToken: 'unexpired',
      refreshToken: 'refresh-1',
      accessTokenExpirationDate: IN_ONE_HOUR(),
    });
  });

  // The server judged the token expired (or revoked) while its stored expiry says valid: the clocks
  // disagree. Retrying with the same token would be refused again; it is renewed first.
  it('renews the refused token, then retries once with the new one', async () => {
    getNewToken.mockResolvedValue({ accessToken: 'renewed', refreshToken: 'refresh-2', expiresAt: IN_ONE_HOUR() });
    const client = new ApiClient({ baseUrl: 'http://api.test' });
    const calls = stubTransport(client, [401, 200]);

    const response = await client.request('/news');

    expect(response.status).toBe(200);
    expect(getNewToken).toHaveBeenCalledTimes(1);
    expect(getNewToken).toHaveBeenCalledWith('refresh-1');
    expect(calls).toHaveLength(2);
    expect(calls[1].headers.Authorization).toBe('Bearer renewed');
    expect(calls[1].headers['RetryRequest']).toBeUndefined();
    expect(useOAuthStore.getState().accessToken).toBe('renewed');
  });

  it('clears the token after the retry is refused too, instead of looping', async () => {
    getNewToken.mockResolvedValue({ accessToken: 'renewed', refreshToken: 'refresh-2', expiresAt: IN_ONE_HOUR() });
    const client = new ApiClient({ baseUrl: 'http://api.test' });
    const calls = stubTransport(client, [401, 401]);

    await expect(client.request('/news')).rejects.toBeDefined();

    expect(calls).toHaveLength(2);
    expect(getNewToken).toHaveBeenCalledTimes(1);
    expect(useOAuthStore.getState().accessToken).toBeNull();
  });

  // A revoked sign-in is refused at renewal too; the tokens go, the request fails once
  it('clears the token when the renewal after a 401 is refused', async () => {
    getNewToken.mockRejectedValue(refused(400, { error: 'invalid_grant' }));
    const client = new ApiClient({ baseUrl: 'http://api.test' });
    const calls = stubTransport(client, [401]);

    await expect(client.request('/news')).rejects.toBeDefined();

    expect(calls).toHaveLength(1);
    expect(getNewToken).toHaveBeenCalledTimes(1);
    expect(useOAuthStore.getState().accessToken).toBeNull();
  });
});

// An answer kept under a workspace (a query key) must be that workspace's, whatever is open by the time
// the request leaves: it waits for its token first.
describe('ApiClient and the workspace of a request', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    openWorkspace.workspaceId = 'open';
    useOAuthStore.getState().setAuth({
      accessToken: 'unexpired',
      refreshToken: 'refresh-1',
      accessTokenExpirationDate: IN_ONE_HOUR(),
    });
  });

  afterEach(() => {
    openWorkspace.workspaceId = null;
  });

  it('is the open one by default', async () => {
    const client = new ApiClient({ baseUrl: 'http://api.test' });
    const calls = stubTransport(client, [200]);

    await client.request('/news');

    expect(calls[0].headers['X-Skeleton-OrganizationId']).toBe('open');
  });

  it('is the one the request names, even when another opens while its token is renewed', async () => {
    useOAuthStore.getState().setAuth({
      accessToken: 'expired',
      refreshToken: 'refresh-1',
      accessTokenExpirationDate: Date.now() - 1000,
    });
    getNewToken.mockImplementation(async () => {
      openWorkspace.workspaceId = 'opened-meanwhile';
      return { accessToken: 'renewed', refreshToken: 'refresh-2', expiresAt: IN_ONE_HOUR() };
    });
    const client = new ApiClient({ baseUrl: 'http://api.test' });
    const calls = stubTransport(client, [200]);

    await client.getById('/app-configuration', undefined, { workspaceId: 'asked' });

    expect(openWorkspace.workspaceId).toBe('opened-meanwhile');
    expect(calls[0].headers['X-Skeleton-OrganizationId']).toBe('asked');
  });

  it('is none when the request names none', async () => {
    const client = new ApiClient({ baseUrl: 'http://api.test' });
    const calls = stubTransport(client, [200]);

    await client.getById('/app-configuration', undefined, { workspaceId: null });

    expect(calls[0].headers['X-Skeleton-OrganizationId']).toBeUndefined();
  });

  it.each([['asked', 'asked'], [null, undefined]])('stays the same on the retry after a 401 (%s)', async (workspaceId, header) => {
    getNewToken.mockResolvedValue({ accessToken: 'renewed', refreshToken: 'refresh-2', expiresAt: IN_ONE_HOUR() });
    const client = new ApiClient({ baseUrl: 'http://api.test' });
    const calls = stubTransport(client, [401, 200]);

    await client.getById('/app-configuration', undefined, { workspaceId });

    expect(calls).toHaveLength(2);
    expect(calls[1].headers['X-Skeleton-OrganizationId']).toBe(header);
  });
});

// B-260: once two-factor authentication becomes required from a signed-in user who has none, the
// token endpoint answers the refresh with 400 `access_denied` / `mfa_enrolment_required`. The app
// has nothing to recover: it drops its tokens (ProtectedPage then sends the user through the normal
// login, where the portal shows the forced set-up step) and must not hammer the token endpoint.
describe('ApiClient when the token refresh is refused', () => {
  const refusal = refused(400, { error: 'access_denied', error_description: 'mfa_enrolment_required' });

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    useOAuthStore.getState().setAuth({
      accessToken: 'expired',
      refreshToken: 'refresh-1',
      accessTokenExpirationDate: Date.now() - 1000,
    });
    getNewToken.mockRejectedValue(refusal);
  });

  it('clears the tokens after a single refresh attempt and fails the request', async () => {
    const client = new ApiClient({ baseUrl: 'http://api.test' });
    const calls = stubTransport(client, [401]);

    await expect(client.request('/news')).rejects.toBeDefined();

    expect(getNewToken).toHaveBeenCalledTimes(1);
    expect(getNewToken).toHaveBeenCalledWith('refresh-1');
    expect(useOAuthStore.getState().accessToken).toBeNull();
    expect(useOAuthStore.getState().refreshToken).toBeNull();
    // Sent once, anonymously, and not retried: there is no token left to retry with
    expect(calls).toHaveLength(1);
    expect(calls[0].headers.Authorization).toBeUndefined();
  });

  it('does not refresh again for the requests that follow', async () => {
    const client = new ApiClient({ baseUrl: 'http://api.test' });
    stubTransport(client, [401]);

    await expect(client.request('/news')).rejects.toBeDefined();
    await expect(client.request('/news')).rejects.toBeDefined();

    expect(getNewToken).toHaveBeenCalledTimes(1);
  });
});

// A renewal that got no answer (offline, a network change, the API restarting) or a 5xx (a deploy)
// says nothing about the tokens: they stay, so every tab stays signed in, and the request fails
// rather than going out without a token.
describe('ApiClient when the token refresh fails for a transient reason', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    useOAuthStore.getState().setAuth({
      accessToken: 'expired',
      refreshToken: 'refresh-1',
      accessTokenExpirationDate: Date.now() - 1000,
    });
  });

  it.each([
    ['no answer', () => new TypeError('Failed to fetch')],
    ['a 502', () => refused(502, { error: 'server_error' })],
  ])('keeps the tokens and fails the request on %s', async (_, failure) => {
    getNewToken.mockRejectedValue(failure());
    const client = new ApiClient({ baseUrl: 'http://api.test' });
    const calls = stubTransport(client, [200]);

    await expect(client.request('/news')).rejects.toBeDefined();

    expect(calls).toHaveLength(0);
    expect(getNewToken).toHaveBeenCalledTimes(1);
    expect(useOAuthStore.getState()).toMatchObject({ accessToken: 'expired', refreshToken: 'refresh-1' });
  });

  it('renews and sends the next request once the token endpoint answers again', async () => {
    getNewToken
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce({ accessToken: 'renewed', refreshToken: 'refresh-2', expiresAt: IN_ONE_HOUR() });
    const client = new ApiClient({ baseUrl: 'http://api.test' });
    const calls = stubTransport(client, [200]);

    await expect(client.request('/news')).rejects.toBeDefined();
    const response = await client.request('/news');

    expect(response.status).toBe(200);
    expect(calls).toHaveLength(1);
    expect(calls[0].headers.Authorization).toBe('Bearer renewed');
  });
});

describe('ApiClient.postStream', () => {
  const streamOf = (chunks: string[]) =>
    new ReadableStream<Uint8Array>({
      start(controller) {
        chunks.forEach((chunk) => controller.enqueue(new TextEncoder().encode(chunk)));
        controller.close();
      },
    });

  beforeEach(() => {
    vi.clearAllMocks();
    useOAuthStore.getState().setAuth({
      accessToken: 'unexpired',
      refreshToken: 'refresh-1',
      accessTokenExpirationDate: IN_ONE_HOUR(),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('events', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    const received = async (...payloads: object[]) => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          new Response(streamOf(payloads.map((payload) => `data: ${JSON.stringify(payload)}\n\n`)), {
            status: 200,
          }),
        ),
      );
      const events: unknown[] = [];
      await new ApiClient({ baseUrl: 'http://api.test' }).postStream('/stream', {}, (event) =>
        events.push(event),
      );
      return events;
    };

    it('accepts the provider metadata being gone from message_start and message_delta', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

      const events = await received(
        { type: 'message_start', message: { id: 'msg_1', type: 'message', role: 'assistant', content: [] } },
        { type: 'message_delta' },
      );

      expect(events).toEqual([
        { type: 'message_start', message: { id: 'msg_1', type: 'message', role: 'assistant', content: [] } },
        { type: 'message_delta' },
      ]);
      expect(warn).not.toHaveBeenCalled();
    });

    it('accepts the agent state block and deltas graph agents stream', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

      await received(
        {
          type: 'content_block_start',
          index: 0,
          content_block: { type: 'agent_state', agent_id: 'a', step_name: null, state: {}, mode: 'replace' },
        },
        {
          type: 'content_block_delta',
          index: 0,
          delta: { type: 'step_transition_delta', from_step: null, to_step: 'plan', transition_type: 'start' },
        },
        { type: 'content_block_delta', index: 0, delta: { type: 'agent_state_delta', partial_json: '{}', key: 'k' } },
      );

      expect(warn).not.toHaveBeenCalled();
    });

    it('passes on an event the schema does not describe, warning once and without its values', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const drifted = { type: 'content_block_start', index: 0, content_block: { type: 'text', text: 42 } };

      const events = await received(drifted, drifted, drifted);

      expect(events).toEqual(
        Array(3).fill({ type: 'content_block_start', index: 0, contentBlock: { type: 'text', text: 42 } }),
      );
      expect(warn).toHaveBeenCalledOnce();
      expect(JSON.stringify(warn.mock.calls[0])).not.toContain('42');
    });

    it('keeps the fields a matching event carries beyond the schema', async () => {
      const events = await received({
        type: 'content_block_start',
        index: 0,
        content_block: { type: 'text', text: '', citations: [] },
      });

      expect(events).toEqual([
        { type: 'content_block_start', index: 0, contentBlock: { type: 'text', text: '', citations: [] } },
      ]);
    });
  });
});
