import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReadOrganizationTerms } from '@skeleton/core-api-models';

const WORKSPACE_ID = 'b7d1f3c2-0000-4000-8000-000000000001';

let termsQuery: { data: { id: string; terms: ReadOrganizationTerms | null | undefined } | undefined };
const userOrganizations = vi.fn();

vi.mock('@skeleton/core-api', () => ({
  useGetOrganizationTerms: () => termsQuery,
  useGetUserOrganizations: (_params: unknown, options: { enabled: boolean }) => userOrganizations(options),
}));
let connectedUserId = 'user-1';
vi.mock('@skeleton/core-store-session', () => ({ useConnectedUser: () => ({ id: connectedUserId }) }));
vi.mock('@skeleton/core-workspace', () => ({
  useGetCurrentWorkspaceId: () => WORKSPACE_ID,
  useCurrentOrganization: () => ({ id: WORKSPACE_ID, name: 'Acme Workspace' }),
}));
vi.mock('./terms-acceptance-modal', () => ({
  TermsAcceptanceModal: (props: { organizationId: string; otherWorkspaces: { id: string }[] }) => (
    <div data-testid="terms-modal" data-workspace={props.organizationId}>
      {props.otherWorkspaces.map((other) => other.id).join(',')}
    </div>
  ),
}));

const { WorkspaceTermsGate } = await import('./workspace-terms-gate');
const { WorkspaceTermsNotice } = await import('./workspace-terms-notice');

const terms = (overrides: Partial<ReadOrganizationTerms>): ReadOrganizationTerms => ({
  accepted: false,
  acceptedAt: null,
  promptHidden: false,
  canAccept: true,
  documents: [
    { document: 'terms-of-service', version: 'tos-test-7', url: 'https://legal.test/terms' },
    { document: 'dpa', version: 'dpa-test-4', url: 'https://legal.test/dpa' },
  ],
  acceptances: null,
  exemption: null,
  ...overrides,
});

const loaded = (value: ReadOrganizationTerms | null | undefined, id = WORKSPACE_ID) => {
  termsQuery = { data: { id, terms: value } };
};

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  connectedUserId = 'user-1';
  termsQuery = { data: undefined };
  userOrganizations.mockReturnValue({
    data: { data: [{ id: WORKSPACE_ID, name: 'Acme Workspace' }, { id: 'other-ws', name: 'Other' }] },
  });
});

describe('WorkspaceTermsGate', () => {
  it('shows nothing while the terms load: no prompt that flashes away', () => {
    render(<WorkspaceTermsGate />);

    expect(screen.queryByTestId('terms-modal')).toBeNull();
    expect(userOrganizations).toHaveBeenCalledWith({ enabled: false });
  });

  it('prompts a member of a workspace that has not accepted the current versions, with their other workspaces', () => {
    loaded(terms({}));

    render(<WorkspaceTermsGate />);

    const modal = screen.getByTestId('terms-modal');
    expect(modal.dataset.workspace).toBe(WORKSPACE_ID);
    expect(modal.textContent).toBe('other-ws');
  });

  it.each([
    ['accepted', terms({ accepted: true, acceptedAt: '2026-11-26T10:00:00Z' })],
    ['exempted by staff', terms({ promptHidden: true })],
    ['seen by someone who cannot accept (not a member)', terms({ canAccept: false })],
    ['unreadable (an older backend)', undefined],
  ])('prompts nobody when the workspace is %s', (_case, value) => {
    loaded(value);

    render(<WorkspaceTermsGate />);

    expect(screen.queryByTestId('terms-modal')).toBeNull();
  });

  // A previous workspace's answer, still in the query while the new one loads, decides nothing here
  it('does not prompt with the terms of another workspace', () => {
    loaded(terms({}), 'another-workspace');

    render(<WorkspaceTermsGate />);

    expect(screen.queryByTestId('terms-modal')).toBeNull();
  });
});

describe('WorkspaceTermsNotice', () => {
  it('tells someone who is not a member that a member must accept, and is not a prompt', () => {
    loaded(terms({ canAccept: false }));

    render(<WorkspaceTermsNotice />);

    expect(screen.getByRole('status').textContent).toContain(
      'This workspace has not accepted the current Terms of Service and Data Processing Agreement yet: one of its members needs to.',
    );
  });

  it.each([
    ['a member, who gets the prompt', terms({ canAccept: true })],
    ['an accepted workspace', terms({ canAccept: false, accepted: true })],
    ['an exempted workspace', terms({ canAccept: false, promptHidden: true })],
    ['terms still loading', undefined],
  ])('says nothing to %s', (_case, value) => {
    if (value) {
      loaded(value);
    }

    render(<WorkspaceTermsNotice />);

    expect(screen.queryByRole('status')).toBeNull();
  });

  it('stays dismissed for these versions, and comes back with a new one', () => {
    loaded(terms({ canAccept: false }));
    const { unmount } = render(<WorkspaceTermsNotice />);

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('status')).toBeNull();
    unmount();

    // Another page, the same versions: still dismissed
    const again = render(<WorkspaceTermsNotice />);
    expect(screen.queryByRole('status')).toBeNull();
    again.unmount();

    loaded(terms({
      canAccept: false,
      documents: [{ document: 'terms-of-service', version: 'tos-test-8', url: 'https://legal.test/terms' }],
    }));
    render(<WorkspaceTermsNotice />);
    expect(screen.getByRole('status')).toBeTruthy();
  });

  // A browser shared by two members of the workspace: one dismissing it hides it for that one only
  it('stays for another member of the workspace on the same browser', () => {
    loaded(terms({ canAccept: false }));
    const first = render(<WorkspaceTermsNotice />);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    first.unmount();

    connectedUserId = 'user-2';
    const second = render(<WorkspaceTermsNotice />);
    expect(screen.getByRole('status')).toBeTruthy();
    second.unmount();

    connectedUserId = 'user-1';
    render(<WorkspaceTermsNotice />);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('can still be dismissed where the browser keeps nothing', () => {
    loaded(terms({ canAccept: false }));
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    render(<WorkspaceTermsNotice />);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));

    expect(screen.queryByRole('status')).toBeNull();
    getItem.mockRestore();
    setItem.mockRestore();
  });
});
