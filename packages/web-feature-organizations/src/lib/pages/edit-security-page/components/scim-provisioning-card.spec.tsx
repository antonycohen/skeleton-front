import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ReadScimSettings, ReadScimToken } from '@skeleton/core-api-models';

let settingsQuery: { data?: ReadScimSettings; isLoading: boolean; error?: unknown };
let tokensQuery: {
  data?: { data: ReadScimToken[]; pagination: { count: number } };
  isLoading: boolean;
  error?: unknown;
};
const revokeMutate = vi.fn();

vi.mock('@skeleton/core-api', () => ({
  useGetScimSettings: () => settingsQuery,
  useGetScimTokens: () => tokensQuery,
  useRevokeScimToken: () => ({ mutate: revokeMutate, isPending: false }),
  useCreateScimToken: () => ({ mutate: vi.fn(), reset: vi.fn(), isPending: false, error: null }),
  useUpdateScimEnablement: () => ({ mutate: vi.fn(), isPending: false, error: null }),
  useGetScimGroupMappings: () => ({ data: [], isLoading: false, error: null }),
  useUpdateScimGroupMapping: () => ({ mutate: vi.fn(), isPending: false, error: null }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const { ScimProvisioningCard } = await import('./scim-provisioning-card');

const ORGANIZATION_ID = 'b7d1f3c2-0000-4000-8000-000000000001';
const BASE_URL = `https://api.skeleton.example/scim/v2/organizations/${ORGANIZATION_ID}`;

const settings = (extra: Partial<ReadScimSettings> = {}): ReadScimSettings => ({
  id: ORGANIZATION_ID,
  enabled: false,
  baseUrl: BASE_URL,
  unmetPrerequisites: [],
  lastRequestAt: null,
  managedUserCount: 0,
  deactivatedUserCount: 0,
  groupCount: 0,
  ...extra,
});

const token = (id: string, extra: Partial<ReadScimToken> = {}): ReadScimToken => ({
  id,
  createdAt: '2026-09-01T10:00:00Z',
  createdBy: { id: 'u1', firstName: 'Ada', lastName: 'Lovelace', email: 'ada@acme.com' },
  lastUsedAt: null,
  lastUsedIp: null,
  unused: false,
  ...extra,
});

const withTokens = (...tokens: ReadScimToken[]) => {
  tokensQuery = { data: { data: tokens, pagination: { count: tokens.length } }, isLoading: false };
};

const renderCard = (jitEnabled?: boolean | null) =>
  render(<ScimProvisioningCard organizationId={ORGANIZATION_ID} jitEnabled={jitEnabled} />);

const generateButton = () =>
  screen.getByRole('button', { name: /Generate token/ }) as HTMLButtonElement;

beforeEach(() => {
  vi.clearAllMocks();
  settingsQuery = { data: settings(), isLoading: false };
  withTokens();
});

describe('ScimProvisioningCard', () => {
  describe('prerequisites', () => {
    it('lists what is missing, with links to the cards above, and holds the switch back', () => {
      settingsQuery = {
        data: settings({ unmetPrerequisites: ['no_verified_domain', 'connection_not_enabled'] }),
        isLoading: false,
      };

      renderCard();

      expect(screen.getByText('Before switching provisioning on:')).toBeTruthy();
      expect(screen.getByText(/Verify at least one e-mail domain/)).toBeTruthy();
      expect(screen.getByText(/Enable single sign-on/)).toBeTruthy();
      expect(
        screen.getByRole('link', { name: 'Go to Verified domains' }).getAttribute('href'),
      ).toBe('#sso-verified-domains');
      expect(screen.getByRole('link', { name: 'Go to Status' }).getAttribute('href')).toBe(
        '#sso-status',
      );
      expect(screen.getByRole('switch').getAttribute('data-disabled')).not.toBeNull();
    });

    it('scrolls to the card a prerequisite points at', () => {
      settingsQuery = {
        data: settings({ unmetPrerequisites: ['no_verified_domain'] }),
        isLoading: false,
      };
      const target = document.createElement('div');
      target.id = 'sso-verified-domains';
      target.scrollIntoView = vi.fn();
      document.body.appendChild(target);

      renderCard();
      fireEvent.click(screen.getByRole('link', { name: 'Go to Verified domains' }));

      expect(target.scrollIntoView).toHaveBeenCalled();
      target.remove();
    });

    // A domain removed after SCIM went on: switching it off must stay possible.
    it('still lets an enabled workspace switch provisioning off', () => {
      settingsQuery = {
        data: settings({ enabled: true, unmetPrerequisites: ['no_verified_domain'] }),
        isLoading: false,
      };

      renderCard();

      expect(screen.getByText('Provisioning cannot work until:')).toBeTruthy();
      const toggle = screen.getByRole('switch');
      expect(toggle.getAttribute('data-disabled')).toBeNull();
      fireEvent.click(toggle);
      expect(screen.getByText('Switch off SCIM provisioning?')).toBeTruthy();
    });

    it('offers the switch, behind a confirmation, once nothing is missing', () => {
      renderCard();

      expect(screen.queryByText('Before switching provisioning on:')).toBeNull();
      fireEvent.click(screen.getByRole('switch'));
      expect(screen.getByText('Switch on SCIM provisioning?')).toBeTruthy();
    });
  });

  it('shows the base URL with a copy button', () => {
    renderCard();

    expect((screen.getByLabelText('Base URL') as HTMLInputElement).value).toBe(BASE_URL);
    expect(screen.getByText('Copy to clipboard')).toBeTruthy();
  });

  describe('just-in-time provisioning hint', () => {
    it('suggests switching off account creation at first sign-in while SCIM is on', () => {
      settingsQuery = { data: settings({ enabled: true }), isLoading: false };

      renderCard(true);

      expect(
        screen.getByText(/consider switching off account creation at first sign-in/),
      ).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Go to Provisioning' }).getAttribute('href')).toBe(
        '#sso-provisioning',
      );
    });

    it('says nothing once it is off, or while SCIM is', () => {
      settingsQuery = { data: settings({ enabled: true }), isLoading: false };
      const { unmount } = renderCard(false);
      expect(screen.queryByText(/consider switching off account creation/)).toBeNull();
      unmount();

      settingsQuery = { data: settings({ enabled: false }), isLoading: false };
      renderCard(true);
      expect(screen.queryByText(/consider switching off account creation/)).toBeNull();
    });
  });

  describe('tokens', () => {
    it('shows who created each, when it was last used and from where, and flags the unused', () => {
      withTokens(
        token('t1', { unused: true }),
        token('t2', {
          createdBy: null,
          lastUsedAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
          lastUsedIp: '203.0.113.7',
        }),
      );

      renderCard();

      const rows = screen.getAllByRole('row').slice(1);
      expect(within(rows[0]).getByText('01/09/2026')).toBeTruthy();
      expect(within(rows[0]).getByText('Ada Lovelace')).toBeTruthy();
      expect(within(rows[0]).getByText('Unused for 90 days')).toBeTruthy();
      expect(within(rows[0]).getByText('Never')).toBeTruthy();
      expect(within(rows[1]).getByText('5 minutes ago')).toBeTruthy();
      expect(within(rows[1]).getByText('from 203.0.113.7')).toBeTruthy();
      expect(within(rows[1]).queryByText('Unused for 90 days')).toBeNull();
    });

    it('opens the show-once dialog on Generate token', () => {
      withTokens(token('t1'));

      renderCard();
      expect(generateButton().disabled).toBe(false);
      fireEvent.click(generateButton());

      expect(screen.getByText('Generate a SCIM token')).toBeTruthy();
    });

    it('holds generation back once two tokens exist, and says to revoke one first', () => {
      withTokens(token('t1'), token('t2'));

      renderCard();

      expect(generateButton().disabled).toBe(true);
      expect(screen.getByText(/revoke one\s+first to generate another/)).toBeTruthy();
    });

    it('describes the rotation', () => {
      renderCard();

      expect(
        screen.getByText(/generate a second token, switch\s+your identity provider to it, then revoke the first/),
      ).toBeTruthy();
    });

    it('revokes a token only once confirmed', () => {
      withTokens(token('t1'), token('t2', { createdAt: '2026-09-10T10:00:00Z' }));

      renderCard();
      const secondRow = screen.getAllByRole('row')[2];

      fireEvent.click(within(secondRow).getByText('Revoke'));
      expect(screen.getByText('Revoke the token created on 10/09/2026?')).toBeTruthy();
      fireEvent.click(screen.getByText('Cancel'));
      expect(revokeMutate).not.toHaveBeenCalled();

      fireEvent.click(within(secondRow).getByText('Revoke'));
      fireEvent.click(screen.getByText('Revoke token'));
      expect(revokeMutate).toHaveBeenCalledWith({ organizationId: ORGANIZATION_ID, tokenId: 't2' });
    });
  });

  describe('directory groups', () => {
    it('are shown once provisioning is on', () => {
      settingsQuery = { data: settings({ enabled: true }), isLoading: false };

      renderCard();

      expect(screen.getByText('Directory groups')).toBeTruthy();
      expect(screen.getByText(/has not pushed any group yet/)).toBeTruthy();
    });

    it('are left out while it is off', () => {
      renderCard();

      expect(screen.queryByText('Directory groups')).toBeNull();
    });
  });

  it('says so when the settings cannot be loaded', () => {
    settingsQuery = { data: undefined, isLoading: false, error: { error: 'Forbidden' } };

    renderCard();

    expect(screen.getByText(/The SCIM settings could not be loaded. Forbidden/)).toBeTruthy();
    expect(screen.queryByRole('switch')).toBeNull();
  });
});
