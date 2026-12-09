import {beforeEach, describe, expect, it, vi} from 'vitest';
import {renderHook} from '@testing-library/react';
import {AUTH_SESSION_DROPPED_EVENT} from '@skeleton/core-store-oauth';
import {useReportSessionDrops} from './use-report-session-drops';

const posthog = vi.hoisted(() => ({capture: vi.fn()}));

vi.mock('@posthog/react', () => ({usePostHog: () => posthog}));

describe('useReportSessionDrops', () => {
  beforeEach(() => posthog.capture.mockClear());

  it('reports a dropped session as f.auth_session.dropped, with its reason', () => {
    renderHook(() => useReportSessionDrops());

    window.dispatchEvent(new CustomEvent(AUTH_SESSION_DROPPED_EVENT, {detail: {reason: 'renewal_refused:invalid_grant'}}));

    expect(posthog.capture).toHaveBeenCalledWith('f.auth_session.dropped', {reason: 'renewal_refused:invalid_grant'});
  });

  it('stops listening once unmounted', () => {
    const {unmount} = renderHook(() => useReportSessionDrops());
    unmount();

    window.dispatchEvent(new CustomEvent(AUTH_SESSION_DROPPED_EVENT, {detail: {reason: 'repeated_401'}}));

    expect(posthog.capture).not.toHaveBeenCalled();
  });
});
