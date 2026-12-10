import { describe, expect, it } from 'vitest';
import { customerAppOrigin, customerAppUrl } from './customer-app-url';

describe('customerAppOrigin', () => {
  it('is the app next to each environment’s back office', () => {
    expect(customerAppOrigin({ protocol: 'https:', hostname: 'bo.skeleton.example' })).toBe('https://app.skeleton.example');
    expect(customerAppOrigin({ protocol: 'https:', hostname: 'bo-preprod.skeleton.example' })).toBe('https://app-preprod.skeleton.example');
    expect(customerAppOrigin({ protocol: 'http:', hostname: 'localhost' })).toBe('http://localhost:4200');
  });

  it('is unknown on any other address', () => {
    expect(customerAppOrigin({ protocol: 'https:', hostname: 'admin.example.com' })).toBeNull();
  });
});

describe('customerAppUrl', () => {
  it('is the workspace’s screen in the customer app', () => {
    expect(customerAppUrl('w-1', '/settings/teams', { protocol: 'https:', hostname: 'bo.skeleton.example' })).toBe(
      'https://app.skeleton.example/w/w-1/settings/teams',
    );
  });

  it('adds the leading slash, and is null where the origin is unknown', () => {
    expect(customerAppUrl('w-1', 'dashboard', { protocol: 'http:', hostname: 'localhost' })).toBe('http://localhost:4200/w/w-1/dashboard');
    expect(customerAppUrl('w-1', '/dashboard', { protocol: 'https:', hostname: 'admin.example.com' })).toBeNull();
  });
});
