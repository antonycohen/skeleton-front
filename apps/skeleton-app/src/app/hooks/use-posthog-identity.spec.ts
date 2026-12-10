import {beforeEach, describe, expect, it, vi} from 'vitest';
import {act, renderHook} from '@testing-library/react';
import {useOAuthStore} from '@skeleton/core-store-oauth';
import {useSessionStore} from '@skeleton/core-store-session';
import {useWorkspaceStore} from '@skeleton/core-store-workspace';
import {NO_IDENTITY, syncPostHogIdentity, usePostHogIdentity} from './use-posthog-identity';

const posthog = vi.hoisted(() => ({identify: vi.fn(), group: vi.fn(), reset: vi.fn()}));

vi.mock('@posthog/react', () => ({usePostHog: () => posthog}));

/** An unsigned JWT naming `sub`: the app only decodes it. */
const tokenFor = (sub: string) => `h.${btoa(JSON.stringify({sub})).replace(/=+$/, '')}.s`;

const signIn = (userId: string) =>
  act(() => {
    useOAuthStore.setState({accessToken: tokenFor(userId)});
    useSessionStore.setState({connectedUser: {id: userId} as never});
  });
const openWorkspace = (workspaceId: string | null) => act(() => useWorkspaceStore.setState({workspaceId}));

describe('syncPostHogIdentity', () => {
  beforeEach(() => vi.clearAllMocks());

  it('identifies a user with their id alone, then groups their workspace', () => {
    const next = syncPostHogIdentity(posthog, NO_IDENTITY, {userId: 'u-1', workspaceId: 'w-1'});

    expect(posthog.identify).toHaveBeenCalledWith('u-1');
    expect(posthog.group).toHaveBeenCalledWith('organization', 'w-1');
    expect(posthog.reset).not.toHaveBeenCalled();
    expect(next).toEqual({userId: 'u-1', workspaceId: 'w-1'});
  });

  it('never identifies the same user twice in a row', () => {
    syncPostHogIdentity(posthog, {userId: 'u-1', workspaceId: 'w-1'}, {userId: 'u-1', workspaceId: 'w-1'});

    expect(posthog.identify).not.toHaveBeenCalled();
    expect(posthog.group).not.toHaveBeenCalled();
  });

  it('groups again on a workspace switch, without identifying again', () => {
    const next = syncPostHogIdentity(posthog, {userId: 'u-1', workspaceId: 'w-1'}, {userId: 'u-1', workspaceId: 'w-2'});

    expect(posthog.identify).not.toHaveBeenCalled();
    expect(posthog.group).toHaveBeenCalledWith('organization', 'w-2');
    expect(next).toEqual({userId: 'u-1', workspaceId: 'w-2'});
  });

  it('keeps the last workspace on a page outside any workspace', () => {
    const next = syncPostHogIdentity(posthog, {userId: 'u-1', workspaceId: 'w-1'}, {userId: 'u-1', workspaceId: null});

    expect(posthog.group).not.toHaveBeenCalled();
    expect(next).toEqual({userId: 'u-1', workspaceId: 'w-1'});
  });

  it('resets at sign-out', () => {
    const next = syncPostHogIdentity(posthog, {userId: 'u-1', workspaceId: 'w-1'}, NO_IDENTITY);

    expect(posthog.reset).toHaveBeenCalledTimes(1);
    expect(next).toEqual(NO_IDENTITY);
  });

  it('resets before identifying another user, and groups their workspace even when it is the same', () => {
    const next = syncPostHogIdentity(posthog, {userId: 'u-1', workspaceId: 'w-1'}, {userId: 'u-2', workspaceId: 'w-1'});

    expect(posthog.reset).toHaveBeenCalledTimes(1);
    expect(posthog.identify).toHaveBeenCalledWith('u-2');
    expect(posthog.group).toHaveBeenCalledWith('organization', 'w-1');
    expect(posthog.reset.mock.invocationCallOrder[0]).toBeLessThan(posthog.identify.mock.invocationCallOrder[0]);
    expect(next).toEqual({userId: 'u-2', workspaceId: 'w-1'});
  });

  it('does nothing while nobody is signed in', () => {
    syncPostHogIdentity(posthog, NO_IDENTITY, {userId: null, workspaceId: 'w-1'});

    expect(posthog.identify).not.toHaveBeenCalled();
    expect(posthog.group).not.toHaveBeenCalled();
    expect(posthog.reset).not.toHaveBeenCalled();
  });
});

describe('usePostHogIdentity', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useOAuthStore.setState({accessToken: null});
    useSessionStore.setState({connectedUser: null});
    useWorkspaceStore.setState({workspaceId: null});
  });

  it('identifies the signed-in user once loaded, then groups each workspace opened', () => {
    renderHook(() => usePostHogIdentity());
    expect(posthog.identify).not.toHaveBeenCalled();

    signIn('u-1');
    openWorkspace('w-1');
    openWorkspace('w-2');

    expect(posthog.identify).toHaveBeenCalledTimes(1);
    expect(posthog.identify).toHaveBeenCalledWith('u-1');
    expect(posthog.group.mock.calls).toEqual([
      ['organization', 'w-1'],
      ['organization', 'w-2'],
    ]);
  });

  it('waits for the loaded user to match the token: a user kept from an earlier session does not count', () => {
    act(() => {
      useOAuthStore.setState({accessToken: tokenFor('u-2')});
      useSessionStore.setState({connectedUser: {id: 'u-1'} as never});
    });

    renderHook(() => usePostHogIdentity());

    expect(posthog.identify).not.toHaveBeenCalled();
  });

  it('resets once the token is gone (sign-out, or a session the app dropped)', () => {
    signIn('u-1');
    renderHook(() => usePostHogIdentity());
    expect(posthog.identify).toHaveBeenCalledWith('u-1');

    act(() => useOAuthStore.setState({accessToken: null}));

    expect(posthog.reset).toHaveBeenCalledTimes(1);
  });
});
