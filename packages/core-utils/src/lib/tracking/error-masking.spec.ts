import { describe, expect, it } from 'vitest';
import { MAX_MASKED_LENGTH, maskExceptionEvent, maskPersonalData } from './error-masking';

describe('maskPersonalData', () => {
  // Personal data cases: a backend masking its own errors should pass the same ones
  it.each([
    ['No account for jane.doe+x@acme.co.uk', 'No account for [email]'],
    ['Visitor 203.0.113.7 refused', 'Visitor [ip] refused'],
    ['Visitor 2001:db8::8a2e:370:7334 refused', 'Visitor [ip] refused'],
    ['Loopback ::1', 'Loopback [ip]'],
    ['Authorization: Bearer abc.DEF-123_456~xyz', 'Authorization: Bearer [credentials]'],
    ['token eyJhbGciOi.eyJzdWIiOiIx.c2lnbmF0dXJl here', 'token [jwt] here'],
    ['Stripe key sk_live_abcdefghijklmnop failed', 'Stripe key [key] failed'],
    [
      'GET https://acme.com/welcome?email=x&utm=y#top failed',
      'GET https://acme.com/welcome?email=[masked]&utm=[masked]#top failed',
    ],
    ['Login refused: password=hunter2, user kept', 'Login refused: password=[masked], user kept'],
    ['config api_key: abc123XYZ missing', 'config api_key: [masked] missing'],
    ['Invalid phone +33 6 12 34 56 78 for contact', 'Invalid phone [phone] for contact'],
  ])('masks %s', (text, masked) => {
    expect(maskPersonalData(text)).toBe(masked);
  });

  it.each([
    'Job 6f1c2a7e-0b4e-4d55-9a51-3c0f7f0c2b11 failed at 12:30:45',
    'Timed out after 30000 ms on version 1.2.3',
    'Unexpected value in Foo::bar at https://acme.com/pricing',
  ])('leaves %s as it is', (text) => {
    expect(maskPersonalData(text)).toBe(text);
  });

  it('masks every occurrence, not only the first', () => {
    expect(maskPersonalData('a@acme.com then b@acme.com')).toBe('[email] then [email]');
  });

  // No lookbehind (Safari before 16.4): the character before a phone or an IP is kept, at the start of a text too
  it.each([
    ['203.0.113.7 refused', '[ip] refused'],
    ['IPs 203.0.113.7,198.51.100.2 refused', 'IPs [ip],[ip] refused'],
    ['(+33 6 12 34 56 78)', '([phone])'],
    ['+33 6 12 34 56 78', '[phone]'],
    ['::1 refused', '[ip] refused'],
    ['v1.2.3.4.5 built', 'v1.2.3.4.5 built'],
    ['Connection refused from 203.0.113.7.', 'Connection refused from [ip].'],
    [`Unknown ${'x'.repeat(70)}@acme.com`, 'Unknown [email]'],
  ])('keeps the text around a masked %s', (text, masked) => {
    expect(maskPersonalData(text)).toBe(masked);
  });

  it.each([
    ['Request failed: {"password":"hunter2","user":"x"}', 'Request failed: {"password":"[masked]","user":"x"}'],
    ['{"refresh_token":"abc.def","expires_in":3600}', '{"refresh_token":"[masked]","expires_in":3600}'],
    ['header x-api-key: 9f8e7d6c missing', 'header x-api-key: [masked] missing'],
    ['access_token=abc123&state=x', 'access_token=[masked]&state=[masked]'],
    ['password: "correct horse battery" refused', 'password: "[masked]" refused'],
  ])('masks the secret of %s', (text, masked) => {
    expect(maskPersonalData(text)).toBe(masked);
  });

  it('cuts a huge text after masking it, so a cut never leaves half an address', () => {
    const before = 'a'.repeat(MAX_MASKED_LENGTH - 5);
    const masked = maskPersonalData(`${before} jane.doe@acme.com ${'b'.repeat(MAX_MASKED_LENGTH)}`);

    expect(masked).toBe(`${before} [ema…[truncated]`);
    expect(masked).not.toContain('jane');
  });

  it.each([
    ['a run with no address', 'a'.repeat(200_000)],
    ['a hyphenated run', 'a-'.repeat(100_000)],
    ['a dotted run', 'a.'.repeat(100_000)],
    ['repeated token starts', 'eyJ'.repeat(70_000)],
    ['repeated secret names', 'token-'.repeat(35_000)],
  ])('masks %s fast', (_name, text) => {
    const start = performance.now();
    const masked = maskPersonalData(text);

    expect(performance.now() - start).toBeLessThan(1000);
    expect(masked.endsWith('…[truncated]')).toBe(true);
  });

  it('defines no lookbehind, which Safari before 16.4 cannot parse', async () => {
    const { readFileSync } = await import('node:fs');
    const source = readFileSync(`${import.meta.dirname}/error-masking.ts`, 'utf8');

    expect(source).not.toMatch(/\(\?<[!=]/);
  });
});

describe('maskExceptionEvent', () => {
  const frames = [{ filename: 'https://app.skeleton.example/assets/index.js', lineno: 12, function: 'onSave' }];

  it('masks the message, the exceptions and the steps, its frames kept', () => {
    const event = {
      event: '$exception',
      properties: {
        $exception_list: [
          { type: 'TypeError', value: 'No account for jane@acme.com', stacktrace: { type: 'raw', frames } },
        ],
        $exception_message: 'No account for jane@acme.com',
        $exception_values: ['No account for jane@acme.com'],
        $exception_steps: [{ $message: 'Signed in as jane@acme.com' }],
        $current_url: 'https://app.skeleton.example/w/0b4e/dashboard',
        $browser: 'Chrome',
      },
    };

    const masked = maskExceptionEvent(event);

    expect(masked?.properties).toEqual({
      $exception_list: [{ type: 'TypeError', value: 'No account for [email]', stacktrace: { type: 'raw', frames } }],
      $exception_message: 'No account for [email]',
      $exception_values: ['No account for [email]'],
      $exception_steps: [{ $message: 'Signed in as [email]' }],
      $current_url: 'https://app.skeleton.example/w/0b4e/dashboard',
      $browser: 'Chrome',
    });
    // The event it was handed stays as it was
    expect(event.properties.$exception_message).toBe('No account for jane@acme.com');
  });

  it('keeps the project key and the ids, which the event cannot be sent without', () => {
    const properties = {
      token: 'phc_abcdefghijklmnopqrstuvwxyz',
      distinct_id: 'c630c200-b774-4a10-8d46-e1512173279b',
      $session_id: '019a0b7e-5c2f-7d3e-9a51-3c0f7f0c2b11',
    };

    expect(maskExceptionEvent({ event: '$exception', properties })?.properties).toEqual(properties);
  });

  it('leaves PostHog’s own properties alone: a browser version is no IP', () => {
    const userAgent = 'Mozilla/5.0 (X11; Linux x86_64) Chrome/141.0.0.0 Safari/537.36';
    const masked = maskExceptionEvent({ event: '$exception', properties: { $raw_user_agent: userAgent } });

    expect(masked?.properties?.['$raw_user_agent']).toBe(userAgent);
  });

  it('leaves every other event alone', () => {
    const event = { event: 'f.auth_session.dropped', properties: { note: 'jane@acme.com' } };

    expect(maskExceptionEvent(event)).toBe(event);
  });

  it('passes a dropped event (null) on', () => {
    expect(maskExceptionEvent(null)).toBeNull();
  });
});
