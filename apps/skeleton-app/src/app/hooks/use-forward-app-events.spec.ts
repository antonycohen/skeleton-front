import {beforeEach, describe, expect, it, vi} from 'vitest';
import {renderHook} from '@testing-library/react';
import {APP_EVENTS, trackAppEvent} from '@skeleton/core-utils';
import {useForwardAppEvents} from './use-forward-app-events';

const posthog = vi.hoisted(() => ({capture: vi.fn()}));

vi.mock('@posthog/react', () => ({usePostHog: () => posthog}));

describe('useForwardAppEvents', () => {
  beforeEach(() => posthog.capture.mockClear());

  it('sends the events the packages announce to PostHog', () => {
    renderHook(() => useForwardAppEvents());

    trackAppEvent(APP_EVENTS.authSessionDropped, {reason: 'repeated_401'});
    trackAppEvent(APP_EVENTS.authSessionDropped, {reason: 'no_refresh_token'});

    expect(posthog.capture.mock.calls).toEqual([
      ['f.auth_session.dropped', {reason: 'repeated_401'}],
      ['f.auth_session.dropped', {reason: 'no_refresh_token'}],
    ]);
  });

  it('stops listening once unmounted', () => {
    const {unmount} = renderHook(() => useForwardAppEvents());
    unmount();

    trackAppEvent(APP_EVENTS.authSessionDropped, {reason: 'repeated_401'});

    expect(posthog.capture).not.toHaveBeenCalled();
  });
});
