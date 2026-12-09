import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StaffActingNotice, StaffActingProvider, useConfirmStaffAction } from './staff-acting';

function ArchiveButton({ onArchive }: { onArchive: () => void }) {
  const confirmStaffAction = useConfirmStaffAction();
  return (
    <button type="button" onClick={() => confirmStaffAction({ action: 'Archive this project', confirmLabel: 'Archive' }, onArchive)}>
      Archive…
    </button>
  );
}

afterEach(cleanup);

describe('staff acting', () => {
  it('runs the action at once and shows no notice in the customer app', () => {
    const onArchive = vi.fn();
    render(
      <>
        <ArchiveButton onArchive={onArchive} />
        <StaffActingNotice />
      </>,
    );

    fireEvent.click(screen.getByText('Archive…'));

    expect(onArchive).toHaveBeenCalledOnce();
    expect(screen.queryByText(/as staff/)).toBeNull();
  });

  it('asks first in the back office, naming the workspace, and runs only once confirmed', () => {
    const onArchive = vi.fn();
    render(
      <StaffActingProvider workspaceName="Acme">
        <ArchiveButton onArchive={onArchive} />
      </StaffActingProvider>,
    );

    fireEvent.click(screen.getByText('Archive…'));

    expect(onArchive).not.toHaveBeenCalled();
    expect(screen.getByRole('alertdialog').textContent).toContain('Archive this project for Acme?');
    fireEvent.click(screen.getByRole('button', { name: 'Archive' }));
    expect(onArchive).toHaveBeenCalledOnce();
  });

  it('does nothing when staff cancel', () => {
    const onArchive = vi.fn();
    render(
      <StaffActingProvider workspaceName="Acme">
        <ArchiveButton onArchive={onArchive} />
      </StaffActingProvider>,
    );

    fireEvent.click(screen.getByText('Archive…'));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onArchive).not.toHaveBeenCalled();
  });

  it('names the workspace in the customer modals opened from the back office', () => {
    render(
      <StaffActingProvider workspaceName="Acme">
        <StaffActingNotice />
      </StaffActingProvider>,
    );

    expect(screen.getByText(/as staff/).textContent).toContain('Acme');
  });
});
