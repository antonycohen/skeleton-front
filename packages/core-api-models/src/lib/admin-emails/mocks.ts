import { AdminEmail, AdminEmailPreview } from './models';

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * A transactional e-mail as the templates are written: a centred card, a heading, a few lines, an
 * indigo button and the link spelled out, the footer. The texts are given filled (the sample values
 * already in).
 */
export function mockTransactionalEmailHtml({
  title,
  previewText,
  heading,
  paragraphs,
  button,
}: {
  /** The document's title. */
  title: string;
  previewText: string | null;
  heading: string;
  paragraphs: string[];
  button?: { text: string; href: string };
}): string {
  const font = 'font-family:Geist, ui-sans-serif, sans-serif';
  const line = (text: string) =>
    `        <p style="margin:0 0 16px;${font};font-size:15px;line-height:22px;color:#010101">${escapeHtml(text)}</p>`;
  return [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '  <head>',
    '    <meta charset="utf-8">',
    '    <meta name="viewport" content="width=device-width, initial-scale=1">',
    `    <title>${escapeHtml(title)}</title>`,
    '  </head>',
    '  <body style="margin:0;padding:0;background-color:#f4f4f5">',
    ...(previewText
      ? [`    <div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(previewText)}</div>`]
      : []),
    '    <div style="max-width:600px;margin:0 auto;padding:32px 12px">',
    '      <div style="background:#ffffff;border-radius:12px;padding:32px 24px;text-align:center">',
    `        <p style="margin:0 0 24px;${font};font-size:20px;font-weight:600;color:#010101">Skeleton</p>`,
    `        <h1 style="margin:0 0 16px;${font};font-size:24px;line-height:30px;font-weight:600;color:#010101">${escapeHtml(heading)}</h1>`,
    ...paragraphs.map(line),
    ...(button
      ? [
          `        <p style="margin:24px 0"><a href="${escapeHtml(button.href)}" style="display:inline-block;background:#6366F1;color:#ffffff;${font};font-size:15px;padding:12px 20px;border-radius:8px;text-decoration:none">${escapeHtml(button.text)}</a></p>`,
          `        <p style="margin:0;${font};font-size:13px;color:#71717a">Copy and paste this link into your browser:<br><a href="${escapeHtml(button.href)}" style="color:#71717a;word-break:break-all">${escapeHtml(button.href)}</a></p>`,
        ]
      : []),
    '      </div>',
    `      <p style="margin:24px 0 0;${font};font-size:12px;color:#71717a;text-align:center">© 2026 Skeleton. All rights reserved.</p>`,
    '    </div>',
    '  </body>',
    '</html>',
  ].join('\n');
}

/**
 * Four of the e-mails, in every category: two in the account one, one of them not in Brevo yet.
 */
export const mockAdminEmails: AdminEmail[] = [
  {
    templateName: 'password-reset',
    title: 'Password reset',
    category: 'account',
    recipient: 'The person who asked for it',
    trigger: 'Someone asks to reset their password on the sign-in page',
    subject: null,
    templateId: '3',
  },
  {
    templateName: 'email-verification',
    title: 'E-mail verification',
    category: 'account',
    recipient: 'The person who signed up',
    trigger: 'Someone signs up with an e-mail address and a password',
    subject: null,
    templateId: null,
  },
  {
    templateName: 'organization-invitation',
    title: 'Workspace invitation',
    category: 'workspace',
    recipient: 'The person invited',
    trigger: 'A member invites someone to the workspace',
    subject: null,
    templateId: '6',
  },
  {
    templateName: 'sso-certificate-expiring',
    title: 'Single sign-on certificate expiring',
    category: 'security',
    recipient: "The workspace's admins",
    trigger: "A certificate of the workspace's identity provider expires within 30 days",
    subject: null,
    templateId: '18',
  },
];

/** The sample values of the password reset. */
export const mockAdminEmailSampleParams: Record<string, unknown> = {
  resetLink: 'https://app.skeleton.example/login/reset-password?token=sample-token',
  env: '[LOCAL]',
};

const passwordResetPreviewText = 'Click the button below to choose a new password.';

/** The password reset, from Brevo, with its sample values. */
export const mockAdminEmailPreview: AdminEmailPreview = {
  templateName: 'password-reset',
  title: 'Password reset',
  category: 'account',
  recipient: 'The person who asked for it',
  trigger: 'Someone asks to reset their password on the sign-in page',
  templateId: '3',
  source: 'brevo',
  sourceNote: null,
  subject: 'Reset your password',
  previewText: passwordResetPreviewText,
  html: mockTransactionalEmailHtml({
    title: 'Reset Your Password',
    previewText: passwordResetPreviewText,
    heading: 'Reset your password',
    paragraphs: [
      'We received a request to reset the password of your Skeleton account.',
      passwordResetPreviewText,
      "If you didn't ask for it, you can safely ignore this email: your password stays as it is.",
    ],
    button: { text: 'Reset password', href: String(mockAdminEmailSampleParams['resetLink']) },
  }),
  params: mockAdminEmailSampleParams,
};
