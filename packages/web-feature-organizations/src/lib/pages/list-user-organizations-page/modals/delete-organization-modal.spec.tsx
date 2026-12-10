import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { Organization } from '@skeleton/core-api-models';

const removeMutate = vi.fn();
let removeState = { isPending: false };

vi.mock('@skeleton/core-api', () => ({
  useRemoveOrganization: () => ({ mutate: removeMutate, ...removeState }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn() } }));

class ResizeObserverStub {
  observe(): void {/* nothing reacts to a resize in these tests */}
  unobserve(): void {/* nothing was observed */}
  disconnect(): void {/* nothing was observed */}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;

const { DeleteOrganizationModal } = await import('./delete-organization-modal');

const ORGANIZATION = { id: 'b7d1f3c2-0000-4000-8000-000000000001', name: 'Acme', deleteAt: null } as Organization;

const renderModal = (onOpenChange = vi.fn()) => {
  render(
    <MemoryRouter>
      <DeleteOrganizationModal open onOpenChange={onOpenChange} organization={ORGANIZATION} />
    </MemoryRouter>,
  );
  return onOpenChange;
};

beforeEach(() => {
  vi.clearAllMocks();
  removeState = { isPending: false };
});

describe('DeleteOrganizationModal', () => {
  it('says what really happens: the date, usable until then, the archive from support, what is kept, the subscription', () => {
    renderModal();

    expect(screen.getByText(/deleted 14 days after this request/i)).toBeTruthy();
    // No date before the API set one: none computed from the browser's clock
    expect(screen.queryByText(/\b(January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, \d{4}/)).toBeNull();
    expect(screen.getByText(/stays fully usable/i)).toBeTruthy();
    // The archive comes from support: the app has no screen, so no link
    expect(screen.getByText(/can be requested from support before the deletion date/i)).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText(/what is kept, for legal reasons/i)).toBeTruthy();
    expect(screen.getByText(/invoices and subscriptions/i)).toBeTruthy();
    expect(screen.getByText(/end of its current period/i)).toBeTruthy();
    // No e-mail is sent: the old sentence about cancelling by e-mail is gone
    expect(screen.queryByText(/via email/i)).toBeNull();
  });

  it('says the date the API set once the deletion is scheduled, not a delay counted from now', () => {
    render(
      <MemoryRouter>
        <DeleteOrganizationModal
          open
          onOpenChange={vi.fn()}
          organization={{ ...ORGANIZATION, deleteAt: '2026-12-11T09:00:00Z' } as Organization}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText(/scheduled for deletion on December 11, 2026/i)).toBeTruthy();
    expect(screen.queryByText(/days from now/i)).toBeNull();
    // Nothing to schedule again: no confirmation, no submit, and where it is cancelled
    expect(screen.queryByRole('button', { name: /schedule deletion/i })).toBeNull();
    expect(screen.queryByLabelText(/type "delete" to confirm/i)).toBeNull();
    expect(screen.getByText(/cancel the deletion from its dashboard/i)).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /^close$/i }).length).toBeGreaterThan(0);
  });

  it('schedules the deletion only once DELETE is typed', () => {
    renderModal();
    const submit = screen.getByRole('button', { name: /schedule deletion/i }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText(/type "delete" to confirm/i), { target: { value: 'DELETE' } });
    expect(submit.disabled).toBe(false);
  });

  it('cannot be closed while the request runs', () => {
    removeState = { isPending: true };
    const onOpenChange = renderModal();

    const cancel = screen.getByRole('button', { name: /^cancel$/i }) as HTMLButtonElement;
    expect(cancel.disabled).toBe(true);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});
