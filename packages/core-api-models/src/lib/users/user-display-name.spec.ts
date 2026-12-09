import { describe, expect, it } from 'vitest';
import { DELETED_USER_LABEL, isErasedUser, userDisplayName } from './user-display-name';

describe('userDisplayName', () => {
  it('names a user by first and last name, else by address', () => {
    expect(userDisplayName({ firstName: 'Monica', lastName: 'Hall', email: 'monica@raviga.test' })).toBe('Monica Hall');
    expect(userDisplayName({ firstName: 'Monica', lastName: null, email: 'monica@raviga.test' })).toBe('Monica');
    expect(userDisplayName({ firstName: null, lastName: null, email: 'monica@raviga.test' })).toBe('monica@raviga.test');
  });

  it('reads "Deleted user" for an erased account: no name and no address left', () => {
    expect(DELETED_USER_LABEL).toBe('Deleted user');
    expect(userDisplayName({ firstName: null, lastName: null, email: null })).toBe('Deleted user');
    expect(userDisplayName({ firstName: ' ', lastName: '', email: '' })).toBe('Deleted user');
    expect(userDisplayName({})).toBe('Deleted user');
    expect(isErasedUser({ firstName: null, lastName: null, email: null })).toBe(true);
    expect(isErasedUser({ firstName: 'Monica', lastName: null, email: null })).toBe(false);
    expect(isErasedUser({ firstName: null, lastName: null, email: 'monica@raviga.test' })).toBe(false);
  });

  it('reads the label the screen gives, in its language', () => {
    expect(userDisplayName({ firstName: null, lastName: null, email: null }, 'Utilisateur supprimé')).toBe('Utilisateur supprimé');
    expect(userDisplayName({ firstName: 'Monica', lastName: null, email: null }, 'Utilisateur supprimé')).toBe('Monica');
  });
});
