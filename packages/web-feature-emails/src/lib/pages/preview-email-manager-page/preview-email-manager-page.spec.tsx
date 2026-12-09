import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AdminEmailPreview, mockAdminEmailPreview } from '@skeleton/core-api-models';
import { EmailPreviewManagerPage } from './preview-email-manager-page';

/** What the mocked preview hook answers, and what it was asked. */
const server: {
  data: AdminEmailPreview | undefined;
  isLoading: boolean;
  error: { httpCode: number; error: string } | null;
} = { data: undefined, isLoading: false, error: null };
const asked: string[] = [];

vi.mock('@skeleton/core-api', async (original) => ({
  ...((await original()) as Record<string, unknown>),
  useGetAdminEmailPreview: (templateName: string) => {
    asked.push(templateName);
    return server;
  },
}));
vi.mock('@skeleton/web-layout', () => ({
  LayoutContent: ({ children }: { children: unknown }) => children,
  LayoutHeader: ({
    pageTitle,
    titleAddon,
    pageDescription,
  }: {
    pageTitle: string;
    titleAddon?: unknown;
    pageDescription?: string;
  }) => (
    <div data-testid="header">
      <h1>
        {pageTitle}
        {titleAddon as never}
      </h1>
      <p>{pageDescription}</p>
    </div>
  ),
  LayoutTopbar: () => null,
  useBreadcrumb: () => [],
}));

const renderPage = (url = '/emails/password-reset') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/emails/:templateName" element={<EmailPreviewManagerPage />} />
      </Routes>
    </MemoryRouter>,
  );

describe('EmailPreviewManagerPage', () => {
  beforeEach(() => {
    Object.assign(server, { data: mockAdminEmailPreview, isLoading: false, error: null });
    asked.length = 0;
  });

  it('shows the title, template name and category, who gets it and when, the subject, the preview text and the source', () => {
    renderPage();

    expect(asked[asked.length - 1]).toBe('password-reset');
    const header = within(screen.getByTestId('header'));
    expect(header.getByRole('heading').textContent).toBe('Password resetAccount');
    expect(header.getByText('password-reset')).toBeTruthy();
    expect(screen.getByText('The person who asked for it')).toBeTruthy();
    expect(screen.getByText('Someone asks to reset their password on the sign-in page')).toBeTruthy();
    expect(screen.getByText('Reset your password')).toBeTruthy();
    expect(screen.getByText(String(mockAdminEmailPreview.previewText))).toBeTruthy();
    expect(screen.getByText('Brevo template #3')).toBeTruthy();
    expect(screen.getByTestId('email-sample-note').textContent).toBe('Filled with sample values: nothing is sent.');
  });

  it('shows the e-mail in a frame without any permission, at a desktop or a mobile width', () => {
    renderPage();

    const frame = screen.getByTitle('Preview of the e-mail password-reset');
    expect(frame.tagName).toBe('IFRAME');
    // No script, no same origin: the attribute present and empty.
    expect(frame.getAttribute('sandbox')).toBe('');
    expect(frame.getAttribute('srcdoc')).toBe(mockAdminEmailPreview.html);
    expect(frame.getAttribute('src')).toBeNull();
    expect(frame.style.width).toBe('600px');

    fireEvent.click(within(screen.getByRole('group', { name: 'Width' })).getByRole('button', { name: 'Mobile' }));
    expect(frame.style.width).toBe('375px');
  });

  it('folds the sample values, named as the templates read them', () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /Params used \(2\)/ }));

    const table = within(screen.getByRole('table', { name: 'Params used' }));
    const resetLink = table.getByText('resetLink').closest('tr') as HTMLElement;
    expect(within(resetLink).getByText(String(mockAdminEmailPreview.params['resetLink']))).toBeTruthy();
    expect(table.getByText('[LOCAL]')).toBeTruthy();
  });

  it("shows the repository's source with its reason, and says the subject is not known from it", () => {
    server.data = {
      ...mockAdminEmailPreview,
      templateId: null,
      source: 'repository',
      sourceNote: 'The template is not created in Brevo yet: this is its source in the backend repository.',
      subject: null,
    };
    renderPage();

    expect(screen.getByText('Repository source')).toBeTruthy();
    expect(
      screen.getByText('The template is not created in Brevo yet: this is its source in the backend repository.'),
    ).toBeTruthy();
    expect(screen.getByText("Set in Brevo: not known from the repository's source")).toBeTruthy();
  });

  it('shows the note and nothing to show, without a frame, when there is no HTML', () => {
    server.data = {
      ...mockAdminEmailPreview,
      templateName: 'email-verification',
      templateId: null,
      source: 'repository',
      sourceNote: 'The template is not created in Brevo, and the repository has no source for it: nothing to show.',
      subject: null,
      previewText: null,
      html: null,
      params: { env: '[LOCAL]' },
    };
    renderPage('/emails/email-verification');

    expect(
      screen.getByText('The template is not created in Brevo, and the repository has no source for it: nothing to show.'),
    ).toBeTruthy();
    expect(screen.getByTestId('email-no-html').textContent).toContain('Nothing to show');
    expect(screen.queryByTitle(/Preview of the e-mail/)).toBeNull();
    expect(screen.queryByRole('group', { name: 'Width' })).toBeNull();
  });

  it("shows a warning of Brevo's under its template", () => {
    server.data = { ...mockAdminEmailPreview, sourceNote: 'The template is inactive in Brevo.' };
    renderPage();

    expect(screen.getByText('Brevo template #3')).toBeTruthy();
    expect(screen.getByText('The template is inactive in Brevo.')).toBeTruthy();
  });

  it('says there is no such e-mail on a 404, and shows any other failure', () => {
    server.data = undefined;
    server.error = { httpCode: 404, error: 'No such e-mail template' };
    const { unmount } = renderPage('/emails/nope');

    expect(screen.getByRole('alert').textContent).toContain('No such e-mail');
    expect(screen.getByTestId('header').textContent).toContain('nope');
    unmount();

    server.error = { httpCode: 403, error: 'Access denied' };
    renderPage();
    expect(screen.getByRole('alert').textContent).toContain('The preview could not be loaded');
    expect(screen.getByRole('alert').textContent).toContain('Access denied');
  });
});
