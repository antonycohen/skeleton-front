import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ReadScimGroupMapping } from '@skeleton/core-api-models';

let mappingsQuery: {
  data?: ReadScimGroupMapping[];
  isLoading: boolean;
  error?: { error: string } | null;
};
const selectMutate = vi.fn();
const modalMutate = vi.fn();
let modalError: { error: string } | null = null;

// The section and the Admin dialog each hold a mutation: the section's toasts its errors, the
// dialog keeps its refusal on screen.
vi.mock('@skeleton/core-api', () => ({
  useGetScimGroupMappings: () => mappingsQuery,
  useUpdateScimGroupMapping: (options?: { onError?: unknown }) =>
    options?.onError
      ? { mutate: selectMutate, isPending: false, error: null }
      : { mutate: modalMutate, isPending: false, error: modalError },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const { ScimGroupMappings } = await import('./scim-group-mappings');

// Radix selects measure themselves and scroll their items through APIs jsdom has not.
class ResizeObserverStub {
  observe(): void {/* nothing reacts to a resize in these tests */}
  unobserve(): void {/* nothing was observed */}
  disconnect(): void {/* nothing was observed */}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
Element.prototype.scrollIntoView ??= vi.fn();
Element.prototype.hasPointerCapture ??= () => false;

const ORGANIZATION_ID = 'b7d1f3c2-0000-4000-8000-000000000001';

const group = (
  groupId: string,
  displayName: string,
  extra: Partial<ReadScimGroupMapping> = {},
): ReadScimGroupMapping => ({
  groupId,
  displayName,
  externalId: `ext-${groupId}`,
  memberCount: 3,
  role: null,
  updatedAt: '2026-09-20T10:00:00Z',
  ...extra,
});

const renderSection = () =>
  render(<ScimGroupMappings organizationId={ORGANIZATION_ID} />);

/** Opens a row's role select with the keyboard, the way jsdom can drive Radix, and picks a role. */
const pickRole = (groupName: string, label: string) => {
  const trigger = screen.getByRole('combobox', { name: `Role of ${groupName}` });
  fireEvent.keyDown(trigger, { key: 'Enter' });
  fireEvent.click(screen.getByRole('option', { name: label }));
};

beforeEach(() => {
  vi.clearAllMocks();
  modalError = null;
  mappingsQuery = {
    data: [
      group('g1', 'Engineering', { role: 'editor', memberCount: 12 }),
      group('g2', 'Leadership', { memberCount: 4 }),
    ],
    isLoading: false,
    error: null,
  };
});

// Reset here rather than at the end of a test, so that a failed assertion cannot leak the stub.
afterEach(() => {
  vi.unstubAllEnvs();
});

describe('ScimGroupMappings', () => {
  it('lists each group with its member count and mapped role, and the precedence rule', () => {
    renderSection();

    const rows = screen.getAllByRole('row').slice(1);
    expect(within(rows[0]).getByText('Engineering')).toBeTruthy();
    expect(within(rows[0]).getByText('12')).toBeTruthy();
    expect(within(rows[0]).getByRole('combobox').textContent).toContain('Editor');
    expect(within(rows[1]).getByRole('combobox').textContent).toContain('-');
    expect(screen.getByText(/gets the highest of their roles/)).toBeTruthy();
    expect(screen.getByText(/Groups have no other effect/)).toBeTruthy();
  });

  it('maps a group to Viewer or Editor straight away', () => {
    renderSection();

    pickRole('Leadership', 'Viewer');

    expect(selectMutate).toHaveBeenCalledWith({
      organizationId: ORGANIZATION_ID,
      groupId: 'g2',
      role: 'viewer',
    });
  });

  it('deletes the mapping on -', () => {
    renderSection();

    pickRole('Engineering', '-');

    expect(selectMutate).toHaveBeenCalledWith({
      organizationId: ORGANIZATION_ID,
      groupId: 'g1',
      role: null,
    });
  });

  it('maps a group to Admin only once confirmed, naming the group and its member count', () => {
    renderSection();

    pickRole('Leadership', 'Admin');

    expect(selectMutate).not.toHaveBeenCalled();
    expect(screen.getByText('Map Leadership to Admin?')).toBeTruthy();
    expect(screen.getByText(/The 4 members of this group become admins/)).toBeTruthy();

    fireEvent.click(screen.getByText('Cancel'));
    expect(modalMutate).not.toHaveBeenCalled();
    expect(screen.queryByText('Map Leadership to Admin?')).toBeNull();

    pickRole('Leadership', 'Admin');
    fireEvent.click(screen.getByText('Map to Admin'));

    expect(modalMutate).toHaveBeenCalledWith({
      organizationId: ORGANIZATION_ID,
      groupId: 'g2',
      role: 'admin',
      confirmAdmin: true,
    });
  });

  it('shows the API’s refusal in the Admin dialog', () => {
    modalError = { error: 'This change would leave the workspace without an admin.' };
    renderSection();

    pickRole('Leadership', 'Admin');

    expect(
      screen.getByText('This change would leave the workspace without an admin.'),
    ).toBeTruthy();
  });

  it('explains how to push groups while there is none, with a link to the documentation', () => {
    vi.stubEnv('VITE_DOCUMENTATION_URL', 'https://docs.example.com/');
    mappingsQuery = { data: [], isLoading: false, error: null };

    renderSection();

    expect(screen.getByText(/has not pushed any group yet/)).toBeTruthy();
    expect(screen.getByText(/Push Groups/)).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'How to push groups' }).getAttribute('href'),
    ).toBe('https://docs.example.com/');
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('leaves the help link out without a documentation address', () => {
    vi.stubEnv('VITE_DOCUMENTATION_URL', '');
    mappingsQuery = { data: [], isLoading: false, error: null };

    renderSection();

    expect(screen.getByText(/has not pushed any group yet/)).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'How to push groups' })).toBeNull();
  });
});
