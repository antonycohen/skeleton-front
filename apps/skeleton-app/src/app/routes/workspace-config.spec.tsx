import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { skeletonApi } from '@skeleton/core-api';
import { ReadAppConfiguration } from '@skeleton/core-api-models';
import { ConfigProvider, useConfig } from '@skeleton/core-config';

/** The flags of a person whose workspace `with` alone has the AI assistant. */
const flagsIn = (workspaceId: string | null) =>
  ({ featuresConfigurations: { aiAssistant: { enabled: workspaceId === 'with', version: 1 } } }) as ReadAppConfiguration;

/** Every value the screen rendered with: a wrong one for an instant is enough for a route to redirect. */
const rendered: boolean[] = [];

function Screen() {
  const assistant = useConfig().isFeatureEnabled('aiAssistant');
  rendered.push(assistant);
  return <span>{assistant ? 'assistant on' : 'assistant off'}</span>;
}

const app = (queryClient: QueryClient, workspaceId?: string) => (
  <QueryClientProvider client={queryClient}>
    <ConfigProvider>
      {workspaceId === undefined ? <Screen /> : <ConfigProvider workspaceId={workspaceId}><Screen /></ConfigProvider>}
    </ConfigProvider>
  </QueryClientProvider>
);

describe('the feature flags of a workspace', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.restoreAllMocks();
    rendered.length = 0;
    queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: 1, retryDelay: 10 } } });
  });

  it('are waited for, so that a screen never renders with their defaults', async () => {
    let answer: () => void = () => undefined;
    vi.spyOn(skeletonApi.appConfiguration, 'getAppConfiguration').mockImplementation((workspaceId) =>
      workspaceId === null
        ? Promise.resolve(flagsIn(null))
        : new Promise((resolve) => { answer = () => resolve(flagsIn(workspaceId)); }));

    render(app(queryClient, 'with'));
    await waitFor(() => expect(queryClient.getQueryData(['app-configuration', null])).toBeDefined());
    expect(screen.queryByText(/assistant/)).toBeNull();

    await act(async () => answer());
    expect(await screen.findByText('assistant on')).toBeTruthy();
    expect(rendered).not.toContain(false);
  });

  it('follow the workspace on a switch, never showing the ones of the workspace left', async () => {
    const get = vi.spyOn(skeletonApi.appConfiguration, 'getAppConfiguration')
      .mockImplementation(async (workspaceId) => flagsIn(workspaceId));

    const { rerender } = render(app(queryClient, 'with'));
    expect(await screen.findByText('assistant on')).toBeTruthy();

    rendered.length = 0;
    rerender(app(queryClient, 'without'));
    expect(await screen.findByText('assistant off')).toBeTruthy();
    expect(rendered).not.toContain(true);

    // Back to the first one: its flags were kept apart, nothing is asked again
    rendered.length = 0;
    rerender(app(queryClient, 'with'));
    expect(screen.getByText('assistant on')).toBeTruthy();
    expect(rendered).not.toContain(false);
    expect(get.mock.calls.map(([workspaceId]) => workspaceId).sort()).toEqual([null, 'with', 'without'].sort());
  });

  it('are waited for through a failed attempt, so that its retry is not too late', async () => {
    let attempts = 0;
    vi.spyOn(skeletonApi.appConfiguration, 'getAppConfiguration').mockImplementation(async (workspaceId) => {
      if (workspaceId === 'with' && ++attempts === 1) throw new Error('502');
      return flagsIn(workspaceId);
    });

    render(app(queryClient, 'with'));

    expect(await screen.findByText('assistant on')).toBeTruthy();
    expect(attempts).toBe(2);
    expect(rendered).not.toContain(false);
  });

  it('do not hold the screens once every attempt has failed', async () => {
    const get = vi.spyOn(skeletonApi.appConfiguration, 'getAppConfiguration').mockRejectedValue(new Error('offline'));

    render(app(queryClient, 'with'));

    expect(await screen.findByText('assistant off')).toBeTruthy();
    expect(get.mock.calls.filter(([workspaceId]) => workspaceId === 'with')).toHaveLength(2);
  });

  it('are not waited for outside any workspace', () => {
    vi.spyOn(skeletonApi.appConfiguration, 'getAppConfiguration').mockReturnValue(new Promise(() => undefined));

    render(app(queryClient));

    expect(screen.getByText('assistant off')).toBeTruthy();
  });
});
