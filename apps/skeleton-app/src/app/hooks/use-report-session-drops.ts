import {useEffect} from 'react';
import {usePostHog} from '@posthog/react';
import {AUTH_SESSION_DROPPED_EVENT, AuthSessionDropped} from '@skeleton/core-store-oauth';
import {APP_EVENTS} from '@skeleton/core-utils';

/**
 * Reports each session the app dropped on its own (a refused renewal, a token the API keeps
 * refusing, the signed-in user not loading) with its reason: the server only sees some of them, and
 * a sign-out nobody asked for is otherwise invisible.
 */
export const useReportSessionDrops = () => {
  const posthog = usePostHog();

  useEffect(() => {
    const report = (event: Event) => {
      const {reason} = (event as CustomEvent<AuthSessionDropped>).detail;
      posthog?.capture(APP_EVENTS.authSessionDropped, {reason});
    };
    window.addEventListener(AUTH_SESSION_DROPPED_EVENT, report);
    return () => window.removeEventListener(AUTH_SESSION_DROPPED_EVENT, report);
  }, [posthog]);
};
