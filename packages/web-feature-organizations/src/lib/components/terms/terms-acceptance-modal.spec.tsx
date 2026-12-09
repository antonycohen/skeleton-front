import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { ReadOrganizationTerms } from '@skeleton/core-api-models';

const mutate = vi.fn();
let mutationState: { isPending: boolean; error: { httpCode: number; error: string } | null } = {
  isPending: false,
  error: null,
};
let capturedOnError: ((error: { httpCode: number; error: string }) => void) | undefined;
const navigate = vi.fn();
let termsFetching = false;

vi.mock('@skeleton/core-api', () => ({
  useAcceptOrganizationTerms: (options?: { onError?: (error: { httpCode: number; error: string }) => void }) => {
    capturedOnError = options?.onError;
    return { mutate, ...mutationState };
  },
  useGetOrganizationTerms: () => ({ isFetching: termsFetching }),
}));

vi.mock('react-router-dom', () => ({ useNavigate: () => navigate }));

vi.mock('sonner', () => ({ toast: { success: vi.fn() } }));

const { act } = await import('react');
const { TermsAcceptanceModal } = await import('./terms-acceptance-modal');

const ORGANIZATION_ID = 'b7d1f3c2-0000-4000-8000-000000000001';

// Test versions: what the API answers, never typed by the app
const terms: ReadOrganizationTerms = {
  accepted: false,
  acceptedAt: null,
  promptHidden: false,
  canAccept: true,
  documents: [
    { document: 'terms-of-service', version: 'tos-test-7', url: 'https://legal.test/terms' },
    { document: 'dpa', version: 'dpa-test-4', url: 'https://legal.test/dpa' },
    { document: 'privacy-policy', version: 'pp-test-2099', url: 'https://legal.test/privacy' },
  ],
  acceptances: null,
  exemption: null,
};

const modal = (otherWorkspaces = [{ id: 'other-ws', name: 'Other Workspace' }], shown = terms) => (
  <TermsAcceptanceModal
    organizationId={ORGANIZATION_ID}
    organizationName="Acme Workspace"
    terms={shown}
    otherWorkspaces={otherWorkspaces}
  />
);

const renderModal = (otherWorkspaces = [{ id: 'other-ws', name: 'Other Workspace' }]) => render(modal(otherWorkspaces));

const acceptButton = () => screen.getByRole('button', { name: 'Accept' }) as HTMLButtonElement;

beforeEach(() => {
  vi.clearAllMocks();
  mutationState = { isPending: false, error: null };
  capturedOnError = undefined;
  termsFetching = false;
});

describe('TermsAcceptanceModal', () => {
  it('lists the documents the API gave, with their versions and pages', () => {
    renderModal();

    expect(screen.getByText('Terms of Service')).toBeTruthy();
    expect(screen.getByText('(version tos-test-7)')).toBeTruthy();
    expect(screen.getByText('(version dpa-test-4)')).toBeTruthy();
    expect(screen.getByText('(version pp-test-2099)')).toBeTruthy();
    const links = screen.getAllByRole('link').map((link) => link.getAttribute('href'));
    expect(links).toEqual(['https://legal.test/terms', 'https://legal.test/dpa', 'https://legal.test/privacy']);
    screen.getAllByRole('link').forEach((link) => expect(link.getAttribute('target')).toBe('_blank'));
  });

  it('accepts nothing before the box is ticked, then sends the versions shown', () => {
    renderModal();

    expect(acceptButton().disabled).toBe(true);
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(acceptButton());

    expect(mutate).toHaveBeenCalledWith({
      organizationId: ORGANIZATION_ID,
      documents: [
        { document: 'terms-of-service', version: 'tos-test-7' },
        { document: 'dpa', version: 'dpa-test-4' },
        { document: 'privacy-policy', version: 'pp-test-2099' },
      ],
    });
  });

  it('cannot be closed: no corner cross, and Escape leaves it open', () => {
    renderModal();

    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });

    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText('Review and accept the terms')).toBeTruthy();
  });

  it('asks again on a 409: says the documents changed and unticks the box', () => {
    renderModal();
    fireEvent.click(screen.getByRole('checkbox'));

    act(() => capturedOnError?.({ httpCode: 409, error: 'outdated' }));

    expect(screen.getByText(/The documents were updated while this was open/)).toBeTruthy();
    expect((screen.getByRole('checkbox') as HTMLButtonElement).dataset.state).toBe('unchecked');
    expect(acceptButton().disabled).toBe(true);
  });

  it('locks the box and Accept while the documents are read again after a 409, then lets the person agree anew', () => {
    const { rerender } = renderModal();
    fireEvent.click(screen.getByRole('checkbox'));
    act(() => capturedOnError?.({ httpCode: 409, error: 'outdated' }));

    // The 409 made the gate read the documents again: nothing may be ticked nor accepted meanwhile
    termsFetching = true;
    rerender(modal());
    expect((screen.getByRole('checkbox') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('checkbox'));
    expect(acceptButton().disabled).toBe(true);

    // The current versions are in: the person can agree to them
    termsFetching = false;
    rerender(modal());
    fireEvent.click(screen.getByRole('checkbox'));
    expect(acceptButton().disabled).toBe(false);
  });

  it('unticks the box when the documents change under the dialog, and accepts only the versions ticked', () => {
    const { rerender } = renderModal();
    fireEvent.click(screen.getByRole('checkbox'));
    expect(acceptButton().disabled).toBe(false);

    // Read again in the background (the window was focused again): a new version of one document is shown
    const newer: ReadOrganizationTerms = {
      ...terms,
      documents: terms.documents.map((item) => (item.document === 'dpa' ? { ...item, version: 'dpa-test-5' } : item)),
    };
    rerender(modal(undefined, newer));

    expect((screen.getByRole('checkbox') as HTMLButtonElement).dataset.state).toBe('unchecked');
    expect(acceptButton().disabled).toBe(true);
    expect(screen.getByText(/The documents were updated while this was open/)).toBeTruthy();
    fireEvent.click(acceptButton());
    expect(mutate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(acceptButton());
    expect(mutate).toHaveBeenCalledWith({
      organizationId: ORGANIZATION_ID,
      documents: [
        { document: 'terms-of-service', version: 'tos-test-7' },
        { document: 'dpa', version: 'dpa-test-5' },
        { document: 'privacy-policy', version: 'pp-test-2099' },
      ],
    });
  });

  it('keeps the box ticked when the documents are read again unchanged', () => {
    const { rerender } = renderModal();
    fireEvent.click(screen.getByRole('checkbox'));

    rerender(modal(undefined, { ...terms, documents: terms.documents.map((item) => ({ ...item })) }));

    expect((screen.getByRole('checkbox') as HTMLButtonElement).dataset.state).toBe('checked');
    expect(acceptButton().disabled).toBe(false);
    expect(screen.queryByText(/The documents were updated while this was open/)).toBeNull();
  });

  it('shows another refusal as it came', () => {
    mutationState = { isPending: false, error: { httpCode: 403, error: 'Only a member of the workspace accepts the terms for it' } };
    renderModal();

    expect(screen.getByText('Only a member of the workspace accepts the terms for it')).toBeTruthy();
  });

  it('holds every way out while the acceptance is being saved', () => {
    mutationState = { isPending: true, error: null };
    renderModal();

    expect((screen.getByRole('button', { name: 'Sign out' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: /Switch workspace/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('lets the person sign out', () => {
    renderModal();

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(navigate).toHaveBeenCalledWith('/logout');
  });

  it('lets a person with other workspaces switch to one', () => {
    renderModal();

    const trigger = screen.getByRole('button', { name: /Switch workspace/ });
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
    fireEvent.click(within(screen.getByRole('menu')).getByText('Other Workspace'));

    expect(navigate).toHaveBeenCalledWith('/w/other-ws/dispatch');
  });

  it('offers no switch to a person with this workspace only', () => {
    renderModal([]);

    expect(screen.queryByRole('button', { name: /Switch workspace/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy();
  });
});
