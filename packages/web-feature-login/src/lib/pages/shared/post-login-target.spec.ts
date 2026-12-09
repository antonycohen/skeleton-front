import { describe, expect, it } from 'vitest';
import { postLoginTarget } from './post-login-target';

describe('postLoginTarget', () => {
  it('keeps a path of this app, with its query and its hash', () => {
    expect(postLoginTarget('/w/42/settings?tab=billing')).toBe('/w/42/settings?tab=billing');
    expect(postLoginTarget('/w/acme/dashboard#paywall-pro')).toBe('/w/acme/dashboard#paywall-pro');
    expect(postLoginTarget('/')).toBe('/');
  });

  it('refuses a protocol-relative URL hidden behind a hash', () => {
    expect(postLoginTarget('//evil.example#/w/acme/dashboard')).toBeNull();
  });

  it('refuses a protocol-relative URL and the variants browsers normalize into one', () => {
    expect(postLoginTarget('//evil.example')).toBeNull();
    expect(postLoginTarget('//evil.example/login?x=1')).toBeNull();
    expect(postLoginTarget('/\\evil.example')).toBeNull();
    expect(postLoginTarget('/\t/evil.example')).toBeNull();
  });

  it('refuses an absolute URL, a relative path and nothing at all', () => {
    expect(postLoginTarget('https://evil.example/')).toBeNull();
    // eslint-disable-next-line no-script-url -- the value under test is the one that must be refused
    expect(postLoginTarget('javascript:alert(1)')).toBeNull();
    expect(postLoginTarget('settings')).toBeNull();
    expect(postLoginTarget('')).toBeNull();
    expect(postLoginTarget(null)).toBeNull();
  });
});
