import { describe, expect, it } from 'vitest';
import {
  emailCategories,
  emailCategoryLabelKey,
  emailParamText,
  emailPreviewPath,
  emailsPath,
  matchesEmailSearch,
  toEmailCategory,
} from './email-format';

describe('emailsPath', () => {
  it('links the list, filtered on a category when one is given', () => {
    expect(emailsPath()).toBe('/emails');
    expect(emailsPath({ category: 'security' })).toBe('/emails?category=security');
  });
});

describe('emailPreviewPath', () => {
  it("links an e-mail's preview by its template's name, encoded", () => {
    expect(emailPreviewPath('password-reset')).toBe('/emails/password-reset');
    expect(emailPreviewPath('a/b')).toBe('/emails/a%2Fb');
  });
});

describe('toEmailCategory', () => {
  it('reads a category it knows, and nothing else', () => {
    expect(toEmailCategory('security')).toBe('security');
    expect(toEmailCategory('Security')).toBeUndefined();
    expect(toEmailCategory('')).toBeUndefined();
    expect(toEmailCategory(null)).toBeUndefined();
    expect(toEmailCategory('billing', ['account', 'billing'])).toBe('billing');
  });
});

describe('emailCategories', () => {
  it('lists the known categories first, then the others the e-mails carry, once each', () => {
    expect(emailCategories([{ category: 'billing' }, { category: 'account' }, { category: 'billing' }])).toEqual([
      'account',
      'workspace',
      'security',
      'billing',
    ]);
  });

  it('labels only the categories it knows', () => {
    expect(emailCategoryLabelKey('account')).toBe('adminEmails.category.account');
    expect(emailCategoryLabelKey('billing')).toBeNull();
  });
});

describe('matchesEmailSearch', () => {
  const email = { title: 'Password reset', templateName: 'password-reset' };

  it("finds the term in the title or the template's name, case ignored", () => {
    expect(matchesEmailSearch(email, 'RESET')).toBe(true);
    expect(matchesEmailSearch(email, 'password-')).toBe(true);
    expect(matchesEmailSearch(email, '  ')).toBe(true);
    expect(matchesEmailSearch(email, 'invitation')).toBe(false);
  });
});

describe('emailParamText', () => {
  it('shows strings as they are, numbers, flags and null as words, objects as JSON', () => {
    expect(emailParamText('Ada')).toBe('Ada');
    expect(emailParamText(true)).toBe('true');
    expect(emailParamText(false)).toBe('false');
    expect(emailParamText(null)).toBe('null');
    expect(emailParamText(3)).toBe('3');
    expect(emailParamText({ a: 1 })).toBe('{"a":1}');
  });
});
