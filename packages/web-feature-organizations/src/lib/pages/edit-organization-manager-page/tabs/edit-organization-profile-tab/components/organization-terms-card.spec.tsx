import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { ReadOrganizationTerms } from '@skeleton/core-api-models';

const ORGANIZATION_ID = 'b7d1f3c2-0000-4000-8000-000000000001';
const STAFF_ID = 'c0ffee00-0000-4000-8000-000000000001';

const exemptionMutate = vi.fn();
let exemptionState: { isPending: boolean; error: { error: string } | null } = { isPending: false, error: null };
let termsQuery: { data: unknown; isPending: boolean; isError: boolean };

vi.mock('@skeleton/core-api', () => ({
  useGetOrganizationTermsDetails: () => termsQuery,
  useUpdateOrganizationTermsExemption: () => ({ mutate: exemptionMutate, ...exemptionState }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn() } }));

// The dialog's scroll area measures itself: jsdom has no ResizeObserver
class ResizeObserverStub {
  observe(): void {/* nothing reacts to a resize in these tests */}
  unobserve(): void {/* nothing was observed */}
  disconnect(): void {/* nothing was observed */}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;

const { OrganizationTermsCard, latestAcceptancesFirst, termsUserLabel } = await import('./organization-terms-card');

// Test versions: what the API answers, never typed by the app
const terms = (overrides: Partial<ReadOrganizationTerms>): ReadOrganizationTerms => ({
  accepted: true,
  acceptedAt: '2026-11-20T09:30:00Z',
  promptHidden: false,
  canAccept: false,
  documents: [
    { document: 'terms-of-service', version: 'tos-test-7', url: 'https://legal.test/terms' },
    { document: 'dpa', version: 'dpa-test-4', url: 'https://legal.test/dpa' },
  ],
  acceptances: [
    {
      id: '11111111-0000-4000-8000-000000000001',
      acceptedAt: '2026-01-10T08:00:00Z',
      documents: [{ document: 'terms-of-service', version: 'tos-test-6' }, { document: 'dpa', version: 'dpa-test-3' }],
      userId: '22222222-0000-4000-8000-000000000001',
      // Erased since: no name, no e-mail left
      user: { id: '22222222-0000-4000-8000-000000000001', firstName: null, lastName: null, email: null },
    },
    {
      id: '11111111-0000-4000-8000-000000000002',
      acceptedAt: '2026-11-20T09:30:00Z',
      documents: [{ document: 'terms-of-service', version: 'tos-test-7' }, { document: 'dpa', version: 'dpa-test-4' }],
      userId: '22222222-0000-4000-8000-000000000002',
      user: { id: '22222222-0000-4000-8000-000000000002', firstName: 'Ada', lastName: 'Lovelace', email: 'ada@client.test' },
    },
  ],
  exemption: null,
  ...overrides,
});

const loaded = (value: ReadOrganizationTerms) => {
  termsQuery = { data: { id: ORGANIZATION_ID, terms: value }, isPending: false, isError: false };
};

beforeEach(() => {
  vi.clearAllMocks();
  exemptionState = { isPending: false, error: null };
  loaded(terms({}));
});

describe('termsUserLabel', () => {
  it('names a user by name, else e-mail, else as a deleted user', () => {
    expect(termsUserLabel({ id: null, firstName: 'Ada', lastName: 'Lovelace', email: 'ada@client.test' })).toBe('Ada Lovelace');
    expect(termsUserLabel({ id: null, firstName: null, lastName: ' ', email: 'ada@client.test' })).toBe('ada@client.test');
    expect(termsUserLabel({ id: null, firstName: null, lastName: null, email: null })).toBe('Deleted user');
    expect(termsUserLabel(null)).toBe('Deleted user');
  });
});

describe('latestAcceptancesFirst', () => {
  const at = (acceptedAt: string | null) => ({ id: null, acceptedAt, documents: [], userId: null, user: null });

  it('sorts by date, the latest first, whatever order came, and the undated last', () => {
    const sorted = latestAcceptancesFirst([
      at('2026-01-10T08:00:00Z'),
      at(null),
      at('2026-11-20T09:30:00Z'),
      at('2026-05-01T00:00:00Z'),
    ]);

    expect(sorted.map((acceptance) => acceptance.acceptedAt)).toEqual([
      '2026-11-20T09:30:00Z',
      '2026-05-01T00:00:00Z',
      '2026-01-10T08:00:00Z',
      null,
    ]);
  });
});

describe('OrganizationTermsCard', () => {
  it('states nothing before the terms are in', () => {
    termsQuery = { data: undefined, isPending: true, isError: false };

    render(<OrganizationTermsCard organizationId={ORGANIZATION_ID} />);

    expect(screen.getByLabelText('Loading the terms')).toBeTruthy();
    expect(screen.queryByText('Not accepted')).toBeNull();
    expect(screen.queryByText(/Accepted on/)).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('shows the current versions, the acceptance and its history, latest first', () => {
    render(<OrganizationTermsCard organizationId={ORGANIZATION_ID} />);

    expect(screen.getByText('(version tos-test-7)')).toBeTruthy();
    expect(screen.getByText(/Accepted on November 20, 2026/)).toBeTruthy();
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText('Ada Lovelace')).toBeTruthy();
    expect(within(rows[0]).getByText('ada@client.test')).toBeTruthy();
    expect(within(rows[0]).getByText('Terms of Service tos-test-7 · Data Processing Agreement dpa-test-4')).toBeTruthy();
    expect(within(rows[1]).getByText('Deleted user')).toBeTruthy();
  });

  it('shows an exempted workspace as exempted, not as accepted, with who, when and why', () => {
    loaded(terms({
      accepted: false,
      acceptedAt: null,
      promptHidden: true,
      acceptances: [],
      exemption: {
        exempt: true,
        reason: 'MSA-2026-014',
        changedAt: '2026-11-25T14:00:00Z',
        changedById: STAFF_ID,
        changedBy: { id: STAFF_ID, firstName: 'Sam', lastName: 'Support', email: 'sam@skeleton.test' },
      },
    }));

    render(<OrganizationTermsCard organizationId={ORGANIZATION_ID} />);

    expect(screen.getByText('Not accepted')).toBeTruthy();
    expect(screen.getByText('Hidden: the workspace is exempted')).toBeTruthy();
    expect(screen.getByText('No acceptance recorded for this workspace.')).toBeTruthy();
    expect(screen.getByText(/Set by Sam Support on November 25, 2026.* — MSA-2026-014/)).toBeTruthy();
    expect((screen.getByRole('switch') as HTMLButtonElement).dataset.state).toBe('checked');
  });

  it('asks for a reason before exempting, then sends it', () => {
    loaded(terms({ accepted: false, acceptedAt: null }));
    render(<OrganizationTermsCard organizationId={ORGANIZATION_ID} />);

    fireEvent.click(screen.getByRole('switch'));
    expect(exemptionMutate).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Reason (optional)'), { target: { value: 'MSA-2026-014' } });
    fireEvent.click(screen.getByRole('button', { name: 'Hide the prompt' }));

    expect(exemptionMutate).toHaveBeenCalledWith({ organizationId: ORGANIZATION_ID, exempt: true, reason: 'MSA-2026-014' });
  });

  it('measures the reason as it is sent: trimmed, so a trailing newline never makes it too long', () => {
    loaded(terms({ accepted: false, acceptedAt: null }));
    render(<OrganizationTermsCard organizationId={ORGANIZATION_ID} />);
    fireEvent.click(screen.getByRole('switch'));
    const reason = screen.getByLabelText('Reason (optional)');

    fireEvent.change(reason, { target: { value: `${'x'.repeat(500)}\n` } });
    expect(screen.queryByText(/must not exceed 500 characters/)).toBeNull();
    expect((screen.getByRole('button', { name: 'Hide the prompt' }) as HTMLButtonElement).disabled).toBe(false);

    fireEvent.change(reason, { target: { value: 'x'.repeat(501) } });
    expect(screen.getByText(/must not exceed 500 characters/)).toBeTruthy();
  });

  it('cannot be closed while the change is being saved', () => {
    exemptionState = { isPending: true, error: null };
    render(<OrganizationTermsCard organizationId={ORGANIZATION_ID} />);

    fireEvent.click(screen.getByRole('switch'));
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });

    expect(screen.getByText('Hide the terms prompt?')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Cancel' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
  });

  it('shows the refusal of anyone but staff', () => {
    exemptionState = { isPending: false, error: { error: 'Access denied' } };
    render(<OrganizationTermsCard organizationId={ORGANIZATION_ID} />);

    fireEvent.click(screen.getByRole('switch'));

    expect(screen.getByText('Access denied')).toBeTruthy();
  });

  it('gives every row its own key, even rows without an id nor a date', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const anonymous = { id: null, acceptedAt: null, documents: [], userId: null, user: null };
    loaded(terms({ acceptances: [anonymous, anonymous] }));

    render(<OrganizationTermsCard organizationId={ORGANIZATION_ID} />);

    expect(screen.getAllByRole('row').slice(1)).toHaveLength(2);
    expect(consoleError.mock.calls.some((call) => /\bkey\b/.test(String(call[0])))).toBe(false);
    consoleError.mockRestore();
  });

  it('says when the terms cannot be read', () => {
    termsQuery = { data: undefined, isPending: false, isError: true };

    render(<OrganizationTermsCard organizationId={ORGANIZATION_ID} />);

    expect(screen.getByText('The terms of this workspace could not be loaded.')).toBeTruthy();
  });
});
