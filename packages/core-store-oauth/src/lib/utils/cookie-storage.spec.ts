import { afterEach, describe, expect, it, vi } from 'vitest';
import { AUTH_COOKIE_MAX_AGE_SECONDS, createCookieStorage } from './cookie-storage';

describe('createCookieStorage', () => {
  afterEach(() => vi.restoreAllMocks());

  const writtenCookies = () => {
    const writes: string[] = [];
    vi.spyOn(document, 'cookie', 'set').mockImplementation((value: string) => {
      writes.push(value);
    });
    return writes;
  };

  // The sign-in outlives the browser session; each write, every refresh included, restarts the 30 days
  it('keeps the cookie for 30 days on every write', () => {
    const writes = writtenCookies();
    const storage = createCookieStorage<{ token: string }>();

    storage?.setItem('skeleton-auth-store', { state: { token: 'a' }, version: 0 });
    storage?.setItem('skeleton-auth-store', { state: { token: 'b' }, version: 0 });

    expect(AUTH_COOKIE_MAX_AGE_SECONDS).toBe(2_592_000);
    expect(writes).toHaveLength(2);
    writes.forEach((write) => expect(write).toContain(`max-age=${AUTH_COOKIE_MAX_AGE_SECONDS};`));
  });

  it('removes the cookie on the domain it was written to', () => {
    const writes = writtenCookies();
    const storage = createCookieStorage<{ token: string }>();

    storage?.setItem('skeleton-auth-store', { state: { token: 'a' }, version: 0 });
    storage?.removeItem('skeleton-auth-store');

    const domainOf = (write: string) => write.match(/domain=([^;]+)/)?.[1];
    expect(domainOf(writes[1])).toBe(domainOf(writes[0]));
    expect(writes[1]).toContain('expires=Thu, 01 Jan 1970');
  });
});
