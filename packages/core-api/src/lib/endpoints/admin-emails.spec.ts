import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../api-client/api-client';
import { AdminEmailsEndpoint } from './admin-emails';

const client = {
  request: vi.fn(),
  getById: vi.fn(),
};

const endpoint = new AdminEmailsEndpoint(client as unknown as ApiClient);

/** What axios hands back once the instance's transforms are bypassed: the body as text. */
const textResponse = (body: unknown) => ({
  data: typeof body === 'string' ? body : JSON.stringify(body),
  headers: {},
});

beforeEach(() => vi.clearAllMocks());

describe('AdminEmailsEndpoint', () => {
  it('lists every e-mail, as the client camel-cases it', async () => {
    client.getById.mockResolvedValue([
      {
        templateName: 'password-reset',
        title: 'Password reset',
        category: 'account',
        subject: null,
        templateId: '3',
      },
    ]);

    const emails = await endpoint.getAdminEmails();

    expect(client.getById).toHaveBeenCalledWith('/api/v1/admin/emails');
    expect(emails[0].templateName).toBe('password-reset');

    client.getById.mockResolvedValue(null);
    expect(await endpoint.getAdminEmails()).toEqual([]);
  });

  it('camel-cases a preview but keeps its params as the templates name them', async () => {
    client.request.mockResolvedValue(
      textResponse({
        template_name: 'password-reset',
        title: 'Password reset',
        category: 'account',
        recipient: 'The person who asked for it',
        trigger: 'Someone asks to reset their password',
        template_id: '3',
        source: 'brevo',
        source_note: null,
        subject: 'Reset your password',
        preview_text: 'Choose a new password',
        html: '<!DOCTYPE html><html><body>Reset</body></html>',
        params: {
          resetLink: 'https://app.skeleton.example/reset',
          days_left: 12,
          otherCertificateOk: true,
        },
      }),
    );

    const preview = await endpoint.getAdminEmailPreview('password-reset');

    expect(client.request).toHaveBeenCalledWith(
      '/api/v1/admin/emails/password-reset/preview',
      expect.objectContaining({ method: 'GET', responseType: 'text' }),
    );
    expect(preview.templateName).toBe('password-reset');
    expect(preview.templateId).toBe('3');
    expect(preview.sourceNote).toBeNull();
    expect(preview.previewText).toBe('Choose a new password');
    expect(preview.html).toBe('<!DOCTYPE html><html><body>Reset</body></html>');
    expect(preview.params).toEqual({
      resetLink: 'https://app.skeleton.example/reset',
      days_left: 12,
      otherCertificateOk: true,
    });
  });

  it('puts the template name into the path encoded', async () => {
    client.request.mockResolvedValue(textResponse({ template_name: 'a/b' }));

    await endpoint.getAdminEmailPreview('../a/b');

    expect(client.request.mock.calls[0][0]).toBe(
      '/api/v1/admin/emails/..%2Fa%2Fb/preview',
    );
  });

  it('turns a 2xx that is not JSON into an error the page can show', async () => {
    client.request.mockResolvedValue(textResponse('<html>Sign in</html>'));

    await expect(
      endpoint.getAdminEmailPreview('password-reset'),
    ).rejects.toMatchObject({ httpCode: 502 });
  });
});
