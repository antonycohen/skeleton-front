/**
 * The PostHog events the web app sends itself: only what the server cannot see (a click, a copied value, a
 * session the app ended on its own). Names follow `f.<object>.<action>`, as the backend's own events follow
 * `b.<object>.<action>`.
 *
 * Packages never talk to PostHog: they call {@link trackAppEvent}, which announces the event on the
 * window, and the app forwards it to PostHog (`use-forward-app-events.ts` in skeleton-app). A package
 * rendered without the app (Storybook, a unit test) sends nothing.
 *
 * To add an event, name it in {@link APP_EVENTS} and give its properties in {@link AppEventProperties}
 * (snake_case, ids rather than names: no personal data).
 */
export const APP_EVENTS = {
  /** The app ended a session by itself (renewal refused, token refused again and again, user not loading). */
  authSessionDropped: 'f.auth_session.dropped',
} as const;

export type AppEventName = (typeof APP_EVENTS)[keyof typeof APP_EVENTS];

export type AppEventProperties = {
  [APP_EVENTS.authSessionDropped]: { reason: string };
};

/** Window event carrying an app event to the app's PostHog forwarder; `detail` is {@link AppEventDetail}. */
export const APP_EVENT_WINDOW_EVENT = 'skeleton:app-event';

export type AppEventDetail<E extends AppEventName = AppEventName> = {
  event: E;
  properties: AppEventProperties[E];
};

/** Announces an app event; the app sends it to PostHog. Never throws, does nothing outside a browser. */
export function trackAppEvent<E extends AppEventName>(event: E, properties: AppEventProperties[E]): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<AppEventDetail<E>>(APP_EVENT_WINDOW_EVENT, { detail: { event, properties } }),
  );
}
