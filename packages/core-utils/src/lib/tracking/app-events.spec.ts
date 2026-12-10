import { afterEach, describe, expect, it, vi } from 'vitest';
import { APP_EVENT_WINDOW_EVENT, APP_EVENTS, AppEventDetail, trackAppEvent } from './app-events';

describe('APP_EVENTS', () => {
  it('names every event f.<object>.<action>', () => {
    expect(APP_EVENTS).toEqual({
      authSessionDropped: 'f.auth_session.dropped',
    });
    for (const name of Object.values(APP_EVENTS)) {
      expect(name).toMatch(/^f\.[a-z_]+\.[a-z_]+$/);
    }
  });
});

describe('trackAppEvent', () => {
  const listener = vi.fn();

  afterEach(() => {
    window.removeEventListener(APP_EVENT_WINDOW_EVENT, listener);
    listener.mockReset();
  });

  it('announces the event and its properties on the window', () => {
    window.addEventListener(APP_EVENT_WINDOW_EVENT, listener);

    trackAppEvent(APP_EVENTS.authSessionDropped, { reason: 'repeated_401' });

    expect(listener).toHaveBeenCalledTimes(1);
    const { detail } = listener.mock.calls[0][0] as CustomEvent<AppEventDetail>;
    expect(detail).toEqual({
      event: 'f.auth_session.dropped',
      properties: { reason: 'repeated_401' },
    });
  });

  it('does nothing when nobody listens', () => {
    expect(() => trackAppEvent(APP_EVENTS.authSessionDropped, { reason: 'repeated_401' })).not.toThrow();
  });
});
