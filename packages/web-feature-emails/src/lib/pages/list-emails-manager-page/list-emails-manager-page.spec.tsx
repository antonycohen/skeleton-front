import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AdminEmail, mockAdminEmails } from '@skeleton/core-api-models';
import { EmailsListManagerPage } from './list-emails-manager-page';

/** What the mocked list hook answers. */
const server: {
  data: AdminEmail[] | undefined;
  isLoading: boolean;
  error: { error: string } | null;
} = {
  data: undefined,
  isLoading: false,
  error: null,
};

vi.mock('@skeleton/core-api', async (original) => ({
  ...((await original()) as Record<string, unknown>),
  useGetAdminEmails: () => server,
}));
vi.mock('@skeleton/web-layout', () => ({
  LayoutContent: ({ children }: { children: unknown }) => children,
  LayoutHeader: ({ pageTitle }: { pageTitle: string }) => <h1>{pageTitle}</h1>,
  LayoutTopbar: () => null,
  useBreadcrumb: () => [],
}));

/** Where the page is, or where a click led. */
function Location() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname + location.search}</output>;
}

const renderPage = (url = '/emails') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route
          path="/emails"
          element={
            <>
              <EmailsListManagerPage />
              <Location />
            </>
          }
        />
        <Route path="*" element={<Location />} />
      </Routes>
    </MemoryRouter>,
  );

const location = () => screen.getByTestId('location').textContent;
const sections = () => screen.queryAllByRole('region').map((region) => region.getAttribute('aria-labelledby'));
const search = (term: string) =>
  fireEvent.change(screen.getByRole('textbox', { name: 'Search e-mails' }), { target: { value: term } });

describe('EmailsListManagerPage', () => {
  beforeEach(() => {
    Object.assign(server, { data: mockAdminEmails, isLoading: false, error: null });
  });

  it('groups the e-mails by category, in the order of the API, each with its count', () => {
    renderPage();

    expect(sections()).toEqual(['emails-account', 'emails-workspace', 'emails-security']);
    const account = within(screen.getByRole('region', { name: 'Account' }));
    expect(account.getByText('2 e-mails')).toBeTruthy();
    expect(account.getAllByRole('row').slice(1)).toHaveLength(2);
    expect(within(screen.getByRole('region', { name: 'Workspace' })).getByText('1 e-mail')).toBeTruthy();
  });

  it('shows each e-mail: title and template name, recipient, trigger, Brevo template', () => {
    renderPage();

    const account = within(screen.getByRole('region', { name: 'Account' }));
    const reset = within(account.getAllByRole('row')[1]);
    expect(reset.getByRole('link', { name: 'Password reset' }).getAttribute('href')).toBe('/emails/password-reset');
    expect(reset.getByText('password-reset')).toBeTruthy();
    expect(reset.getByText('The person who asked for it')).toBeTruthy();
    expect(reset.getByText('Someone asks to reset their password on the sign-in page')).toBeTruthy();
    expect(reset.getByText('#3')).toBeTruthy();
    // Set in Brevo, not known in the code.
    expect(reset.getByTitle('Set in Brevo: the preview shows it')).toBeTruthy();

    const verification = within(account.getAllByRole('row')[2]);
    expect(verification.getByText('Not in Brevo')).toBeTruthy();
    expect(verification.queryByText(/^#/)).toBeNull();
  });

  it('shows the subject when the code knows it, as written', () => {
    server.data = [{ ...mockAdminEmails[0], subject: '{{ params.organizationName }}: reset your password' }];
    renderPage();

    expect(screen.getByText('{{ params.organizationName }}: reset your password')).toBeTruthy();
  });

  it("opens an e-mail's preview from anywhere on its row", () => {
    renderPage();

    fireEvent.click(screen.getByText('organization-invitation'));

    expect(location()).toBe('/emails/organization-invitation');
  });

  it("searches the title or the template's name, then resets", () => {
    renderPage();

    search('RESET');
    expect(sections()).toEqual(['emails-account']);

    search('invitation');
    expect(sections()).toEqual(['emails-workspace']);
    expect(within(screen.getByRole('region', { name: 'Workspace' })).getByText('1 e-mail')).toBeTruthy();

    search('no such e-mail');
    expect(sections()).toEqual([]);
    expect(screen.getByText('No e-mail matches')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(sections()).toHaveLength(3);
    expect((screen.getByRole('textbox', { name: 'Search e-mails' }) as HTMLInputElement).value).toBe('');
  });

  it('opens on the category of the address, and resets it there', () => {
    renderPage('/emails?category=security');

    expect(sections()).toEqual(['emails-security']);
    expect(screen.getByRole('button', { name: /Category/ }).textContent).toContain('Security');

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(location()).toBe('/emails');
    expect(sections()).toHaveLength(3);
  });

  it('shows every category for a category it does not know', () => {
    renderPage('/emails?category=marketing');

    expect(sections()).toHaveLength(3);
    expect(screen.queryByRole('button', { name: 'Reset' })).toBeNull();
  });

  it('shows a category a newer backend adds after the others, named as sent', () => {
    server.data = [
      ...mockAdminEmails,
      { ...mockAdminEmails[0], templateName: 'invoice-paid', title: 'Invoice paid', category: 'billing' },
    ];
    renderPage('/emails?category=billing');

    expect(sections()).toEqual(['emails-billing']);
    expect(screen.getByRole('heading', { name: 'billing' })).toBeTruthy();
  });

  it('says so when there is no e-mail', () => {
    server.data = [];
    renderPage();

    expect(screen.getByText('No e-mail')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it("shows the API's message when the list fails", () => {
    server.data = undefined;
    server.error = { error: 'Access denied' };
    renderPage();

    expect(screen.getByRole('alert').textContent).toContain('Access denied');
  });
});
