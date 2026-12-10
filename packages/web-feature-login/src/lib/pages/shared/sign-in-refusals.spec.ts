import { describe, expect, it } from 'vitest';
import { asAccountRefusal, asSignInRefusal } from './sign-in-refusals';

describe('asSignInRefusal', () => {
  it('names a refusal the portal can resolve', () => {
    expect(asSignInRefusal('sso_required')).toBe('sso_required');
  });

  it('ignores anything else, names every object inherits included', () => {
    expect(asSignInRefusal('denied')).toBeNull();
    expect(asSignInRefusal('constructor')).toBeNull();
    expect(asSignInRefusal('toString')).toBeNull();
    expect(asSignInRefusal(undefined)).toBeNull();
  });
});

describe('asAccountRefusal', () => {
  it('names a refusal of the account itself', () => {
    expect(asAccountRefusal('account_deactivated')).toBe('account_deactivated');
  });

  it('is not a refusal the portal can resolve, so it never triggers the retry', () => {
    expect(asSignInRefusal('account_deactivated')).toBeNull();
    expect(asAccountRefusal('session_revoked')).toBeNull();
    expect(asAccountRefusal('constructor')).toBeNull();
  });
});
