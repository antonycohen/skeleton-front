import { describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { DeleteAccountConfirmationAlertDialog } from './delete-account-confirmation-alert-dialog';
import { createIntl } from 'react-intl';
import { expectedDeletionDate, formatDeletionDay } from '../../../../shared/account-deletion-copy';

// Rendered without a translation provider: the English catalog, and dates said in English
const english = createIntl({ locale: 'en' });

const renderDialog = (props: Partial<Parameters<typeof DeleteAccountConfirmationAlertDialog>[0]> = {}) => {
  const onConfirm = vi.fn();
  const onSignOut = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <DeleteAccountConfirmationAlertDialog
      open
      onOpenChange={onOpenChange}
      onConfirm={onConfirm}
      onSignOut={onSignOut}
      {...props}
    />,
  );
  return { onConfirm, onSignOut, onOpenChange };
};

describe('DeleteAccountConfirmationAlertDialog', () => {
  it('states the timeline before anything happens: signed out now, deleted on the date, cancelled by a sign-in, erased after', () => {
    renderDialog();

    expect(screen.getByText('Delete your account?')).toBeTruthy();
    expect(screen.getByText('You are signed out now, on every device.')).toBeTruthy();
    expect(screen.getByText(`Your account is deleted on ${formatDeletionDay(english, expectedDeletionDate())}.`)).toBeTruthy();
    expect(screen.getByText('Signing in again before that date cancels the deletion.')).toBeTruthy();
    expect(
      screen.getByText('On that date, your name, email address, profile picture and sign-in details are erased. This cannot be undone.'),
    ).toBeTruthy();
  });

  it('asks for the confirmation word before it deletes anything', () => {
    const { onConfirm } = renderDialog();
    const confirm = screen.getByRole('button', { name: 'Delete my account' });

    fireEvent.click(confirm);
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.change(screen.getByPlaceholderText('DELETE'), { target: { value: 'delete' } });
    fireEvent.click(confirm);
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.change(screen.getByPlaceholderText('DELETE'), { target: { value: 'DELETE' } });
    fireEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape, but not while the deletion request runs', () => {
    const idle = renderDialog();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    expect(idle.onOpenChange).toHaveBeenCalledWith(false);
    cleanup();

    const pending = renderDialog({ isLoading: true });
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    expect(pending.onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByText('Delete your account?')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancel' }).hasAttribute('disabled')).toBe(true);
  });

  it('once scheduled, says the date the API answered and signs this browser out', () => {
    const { onSignOut } = renderDialog({ scheduledDeleteAt: '2026-12-10T14:05:00Z' });

    expect(screen.getByText('Your account is scheduled for deletion')).toBeTruthy();
    expect(screen.getByText(/^Your account will be deleted on December 1[01], 2026 at \d\d:\d\d\.$/)).toBeTruthy();
    expect(screen.getByText('You have been signed out on every device.')).toBeTruthy();
    expect(screen.getByText('To keep your account, sign in again before that date.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Delete my account' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });
});
