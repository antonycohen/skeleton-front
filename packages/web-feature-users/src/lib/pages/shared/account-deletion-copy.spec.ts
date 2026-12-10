import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { createIntl } from 'react-intl';
import { useTranslation } from '@skeleton/core-translations';
import {
  ACCOUNT_DELETION_CONFIRMATION_WORD,
  ACCOUNT_DELETION_DELAY_DAYS,
  expectedDeletionDate,
  formatDeletionDay,
  formatDeletionTime,
} from './account-deletion-copy';

const english = createIntl({ locale: 'en' });
const french = createIntl({ locale: 'fr' });
const translate = () => renderHook(() => useTranslation()).result.current.t;

describe('account deletion copy', () => {
  it("states the server's delay: deleted 14 days later, unless the person signs in again", () => {
    const t = translate();
    expect(ACCOUNT_DELETION_DELAY_DAYS).toBe(14);
    expect(t('account.deleteAccount.description', { days: ACCOUNT_DELETION_DELAY_DAYS })).toBe(
      'Deleting your account signs you out on every device. Your account is deleted 14 days later, unless you sign in again before then. After that, your personal data is erased and cannot be recovered.',
    );
    expect(t('account.deleteAccount.warning', { days: ACCOUNT_DELETION_DELAY_DAYS })).toBe(
      'Signing in again within 14 days cancels the deletion.',
    );
  });

  it('confirms the real timeline: signed out now, deleted on the date, cancelled by a sign-in, erased for good', () => {
    const t = translate();
    expect(t('account.deleteAccount.dialog.signedOutNow')).toBe('You are signed out now, on every device.');
    expect(
      t('account.deleteAccount.dialog.deletedOn', { date: formatDeletionDay(english, new Date(2026, 11, 10, 14, 5)) }),
    ).toBe('Your account is deleted on December 10, 2026.');
    expect(t('account.deleteAccount.dialog.cancelBySigningIn')).toBe('Signing in again before that date cancels the deletion.');
    expect(t('account.deleteAccount.dialog.erasedAfter')).toBe(
      'On that date, your name, email address, profile picture and sign-in details are erased. This cannot be undone.',
    );
    expect(ACCOUNT_DELETION_CONFIRMATION_WORD).toBe('DELETE');
  });

  it('says what happened once it is confirmed, with the date the server answered', () => {
    const t = translate();
    const deleteAt = new Date(2026, 11, 10, 14, 5);
    expect(
      t('account.deleteAccount.scheduled.deletedOn', {
        date: formatDeletionDay(english, deleteAt),
        time: formatDeletionTime(english, deleteAt),
      }),
    ).toBe('Your account will be deleted on December 10, 2026 at 14:05.');
    expect(t('account.deleteAccount.scheduled.signedOut')).toBe('You have been signed out on every device.');
    expect(t('account.deleteAccount.scheduled.cancelBySigningIn')).toBe('To keep your account, sign in again before that date.');
  });

  it('says once that a sign-in cancelled the deletion', () => {
    const t = translate();
    expect(t('account.deleteAccount.cancelled.title')).toBe('Your account deletion was cancelled');
    expect(t('account.deleteAccount.cancelled.description')).toBe(
      'You signed in again before the deletion date, so your account was not deleted.',
    );
  });

  it('no longer claims an immediate, permanent deletion', () => {
    const t = translate();
    const everyWord = [
      t('account.deleteAccount.description', { days: ACCOUNT_DELETION_DELAY_DAYS }),
      t('account.deleteAccount.warning', { days: ACCOUNT_DELETION_DELAY_DAYS }),
      t('account.deleteAccount.dialog.title'),
      t('account.deleteAccount.dialog.intro'),
    ].join(' ');
    expect(everyWord).not.toMatch(/permanently delete your/i);
    expect(everyWord).not.toMatch(/Personal Account/);
    expect(everyWord).not.toMatch(/Account deleted successfully/i);
  });

  it('estimates the date 14 days from the confirmation, said in the active language', () => {
    const now = new Date(2026, 10, 26, 9, 30);
    expect(formatDeletionDay(english, expectedDeletionDate(now))).toBe('December 10, 2026');
    expect(formatDeletionDay(french, expectedDeletionDate(now))).toBe('10 décembre 2026');
    expect(formatDeletionTime(french, new Date(2026, 11, 10, 9, 5))).toBe('09:05');
  });
});
