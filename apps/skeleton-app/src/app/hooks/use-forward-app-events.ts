import {useEffect} from 'react';
import {usePostHog} from '@posthog/react';
import {APP_EVENT_WINDOW_EVENT, AppEventDetail} from '@skeleton/core-utils';

/**
 * Sends to PostHog the app events the packages announce with `trackAppEvent` (`APP_EVENTS` in
 * core-utils): the packages stay unaware of PostHog.
 */
export const useForwardAppEvents = () => {
  const posthog = usePostHog();

  useEffect(() => {
    const forward = (event: Event) => {
      const {event: name, properties} = (event as CustomEvent<AppEventDetail>).detail;
      posthog?.capture(name, properties);
    };
    window.addEventListener(APP_EVENT_WINDOW_EVENT, forward);
    return () => window.removeEventListener(APP_EVENT_WINDOW_EVENT, forward);
  }, [posthog]);
};
