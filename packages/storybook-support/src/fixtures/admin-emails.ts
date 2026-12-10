import {
  mockTransactionalEmailHtml,
  type AdminEmail,
  type AdminEmailPreview,
} from '@skeleton/core-api-models';

/**
 * Every e-mail the backend sends (back office, `/admin/emails`): its transactional ones, in every
 * category, one with nothing to preview. A preview's `params` keep the names the templates read
 * (`resetLink`): the endpoint passes them on as is.
 */

/** The sample values every template also gets. */
const ENV = { env: '[LOCAL]' };

const SAMPLE_WORKSPACE = 'Acme';
const SAMPLE_ADMIN = 'Alex';
const SECURITY_SETTINGS = 'https://app.skeleton.example/settings/security';

/** An e-mail as the fixtures know it: its row, and what its preview shows. */
type TransactionalEmail = Omit<AdminEmail, 'subject'> & {
  /** As set in Brevo, filled with the sample values. */
  subject: string;
  previewText: string | null;
  heading: string;
  paragraphs: string[];
  button?: { text: string; param: string };
  params: Record<string, unknown>;
  /** The preview comes from the repository although the template is in Brevo: Brevo could not be read. */
  brevoUnreachable?: boolean;
};

const TRANSACTIONAL: TransactionalEmail[] = [
  // ── Account ──
  {
    templateName: 'welcome',
    title: 'Welcome',
    category: 'account',
    recipient: 'The person who signed up',
    trigger: 'Someone completes their registration',
    templateId: '2',
    subject: 'Welcome to Skeleton',
    previewText: 'Your account is ready.',
    heading: `Welcome to Skeleton, ${SAMPLE_ADMIN}`,
    paragraphs: ['Your account is ready: create your first workspace and invite your team.'],
    button: { text: 'Open Skeleton', param: 'webappUrl' },
    params: { userName: SAMPLE_ADMIN, webappUrl: 'https://app.skeleton.example' },
  },
  {
    templateName: 'password-reset',
    title: 'Password reset',
    category: 'account',
    recipient: 'The person who asked for it',
    trigger: 'Someone asks to reset their password on the sign-in page',
    templateId: '3',
    subject: 'Reset your password',
    previewText: 'Click the button below to choose a new password.',
    heading: 'Reset your password',
    paragraphs: [
      'We received a request to reset the password of your Skeleton account.',
      'Click the button below to choose a new password.',
      "If you didn't ask for it, you can safely ignore this email: your password stays as it is.",
    ],
    button: { text: 'Reset password', param: 'resetLink' },
    params: { resetLink: 'https://app.skeleton.example/login/reset-password?token=sample-token' },
  },
  {
    templateName: 'otp-verification',
    title: 'Sign-in code',
    category: 'account',
    recipient: 'The person signing in',
    trigger: 'Someone signs in with a one-time code',
    templateId: '5',
    subject: 'Your Skeleton sign-in code',
    previewText: '482913 is your sign-in code.',
    heading: 'Your sign-in code',
    paragraphs: ['Enter this code to sign in: 482913', 'It expires in 10 minutes.'],
    params: { otpCode: '482913' },
  },
  {
    templateName: 'email-change-request',
    title: 'E-mail change request',
    category: 'account',
    recipient: 'The new address',
    trigger: "Someone asks to change their account's e-mail address",
    templateId: '8',
    subject: 'Confirm your new email address',
    previewText: null,
    heading: 'Confirm your new email address',
    paragraphs: ['Confirm this address to sign in to Skeleton with it from now on.'],
    button: { text: 'Confirm my new email', param: 'confirmationLink' },
    params: { confirmationLink: 'https://app.skeleton.example/account/email/confirm?token=sample-token' },
  },
  // ── Workspace ──
  {
    templateName: 'organization-invitation',
    title: 'Workspace invitation',
    category: 'workspace',
    recipient: 'The person invited',
    trigger: 'A member invites someone to the workspace',
    templateId: '6',
    subject: `Ada Lovelace has invited you to join the team ${SAMPLE_WORKSPACE}`,
    previewText: null,
    heading: `Join ${SAMPLE_WORKSPACE} on Skeleton`,
    paragraphs: [
      `Ada Lovelace has invited you to join the team ${SAMPLE_WORKSPACE}.`,
      'This invitation link will expire in 72 hours.',
    ],
    button: { text: 'Accept Invitation', param: 'invitationLink' },
    params: {
      inviterName: 'Ada Lovelace',
      organizationName: SAMPLE_WORKSPACE,
      invitationLink: 'https://app.skeleton.example/invitations/sample-token',
    },
  },
  {
    templateName: 'organization-mfa-required',
    title: 'Two-factor authentication required',
    category: 'workspace',
    recipient: 'Each member of the workspace',
    trigger: 'An admin requires two-factor authentication in the workspace',
    templateId: '12',
    subject: `${SAMPLE_WORKSPACE} now requires two-factor authentication`,
    previewText: null,
    heading: 'Two-factor authentication is now required',
    paragraphs: [
      `Ada Lovelace now requires two-factor authentication in ${SAMPLE_WORKSPACE}. You will set it up at your next sign-in.`,
    ],
    button: { text: 'Sign in', param: 'signInLink' },
    params: {
      memberName: SAMPLE_ADMIN,
      enabledByName: 'Ada Lovelace',
      organizationName: SAMPLE_WORKSPACE,
      signInLink: 'https://app.skeleton.example/login',
    },
    brevoUnreachable: true,
  },
  // ── Security ──
  {
    templateName: 'sso-certificate-expiring',
    title: 'Single sign-on certificate expiring',
    category: 'security',
    recipient: "The workspace's admins",
    trigger: "A certificate of the workspace's identity provider expires within 30 days",
    templateId: '18',
    subject: `A single sign-on certificate of ${SAMPLE_WORKSPACE} expires on January 4`,
    previewText: null,
    heading: 'A single sign-on certificate expires soon',
    paragraphs: [
      `Hi ${SAMPLE_ADMIN}, the certificate 3F:A2:…:9C of the single sign-on connection of ${SAMPLE_WORKSPACE} expires on January 4, in 30 days.`,
      'Upload the new certificate of your identity provider before then, or nobody will be able to sign in through it.',
    ],
    button: { text: 'Open the security settings', param: 'securitySettingsLink' },
    params: {
      adminName: SAMPLE_ADMIN,
      organizationName: SAMPLE_WORKSPACE,
      fingerprint: '3F:A2:…:9C',
      expiresOn: 'January 4',
      daysLeft: 30,
      otherCertificateOk: false,
      securitySettingsLink: SECURITY_SETTINGS,
    },
  },
  {
    templateName: 'sso-sign-in-rejections',
    title: 'Single sign-on sign-ins refused',
    category: 'security',
    recipient: "The workspace's admins",
    trigger: "Sign-ins through the workspace's single sign-on keep being refused for the same reason",
    templateId: '17',
    subject: `Sign-ins through single sign-on keep being refused for ${SAMPLE_WORKSPACE}`,
    previewText: null,
    heading: 'Sign-ins keep being refused',
    paragraphs: [
      `Hi ${SAMPLE_ADMIN}, in the last hour at least 12 sign-ins through the single sign-on connection of ${SAMPLE_WORKSPACE} were refused for the same reason.`,
      'You will not receive this message more than once an hour for the same reason.',
    ],
    button: { text: 'Open the security settings', param: 'securitySettingsLink' },
    params: {
      adminName: SAMPLE_ADMIN,
      organizationName: SAMPLE_WORKSPACE,
      count: 12,
      reason: 'The response is not signed by a certificate of the connection',
      securitySettingsLink: SECURITY_SETTINGS,
    },
  },
  {
    templateName: 'scim-token-unused',
    title: 'SCIM token unused',
    category: 'security',
    recipient: "The workspace's admins",
    trigger: 'A SCIM token of the workspace has not been used for 90 days',
    templateId: null,
    subject: `A SCIM token of ${SAMPLE_WORKSPACE} has not been used for 90 days`,
    previewText: null,
    heading: 'A SCIM token is not used',
    paragraphs: [
      `Hi ${SAMPLE_ADMIN}, a SCIM token of ${SAMPLE_WORKSPACE} created on October 2 has not been used for 90 days.`,
      'If your identity provider no longer provisions users, revoke it.',
    ],
    button: { text: 'Open the security settings', param: 'securitySettingsLink' },
    params: {
      adminName: SAMPLE_ADMIN,
      organizationName: SAMPLE_WORKSPACE,
      createdAt: 'October 2',
      lastUsedAt: null,
      days: 90,
      securitySettingsLink: SECURITY_SETTINGS,
    },
  },
];

const transactionalRow = ({ templateName, title, category, recipient, trigger, templateId }: TransactionalEmail): AdminEmail => ({
  templateName,
  title,
  category,
  recipient,
  trigger,
  // Set in Brevo, not known in the code.
  subject: null,
  templateId,
});

/** Neither a Brevo template nor a source in the repository: its preview has nothing to show. */
const EMAIL_VERIFICATION: AdminEmail = {
  templateName: 'email-verification',
  title: 'E-mail verification',
  category: 'account',
  recipient: 'The person who signed up',
  trigger: 'Someone signs up with an e-mail address and a password',
  subject: null,
  templateId: null,
};

const CATEGORIES = ['account', 'workspace', 'security'];

/** As the API orders them: by category, then as the backend declares them (the sort is stable). */
export const adminEmails: AdminEmail[] = [...TRANSACTIONAL.map(transactionalRow), EMAIL_VERIFICATION].sort(
  (a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category),
);

/** A transactional e-mail from Brevo. */
export const ADMIN_EMAIL_TEMPLATE_NAME = 'password-reset';
/** An e-mail not in Brevo yet: the repository's source, no subject. */
export const ADMIN_REPOSITORY_EMAIL_TEMPLATE_NAME = 'scim-token-unused';
/** In Brevo, but Brevo could not be read: the repository's source, with the reason. */
export const ADMIN_BREVO_UNREACHABLE_EMAIL_TEMPLATE_NAME = 'organization-mfa-required';
/** Neither in Brevo nor in the repository: no HTML, the note says why. */
export const ADMIN_NOTHING_TO_SHOW_EMAIL_TEMPLATE_NAME = EMAIL_VERIFICATION.templateName;

const transactionalPreview = (email: TransactionalEmail): AdminEmailPreview => {
  const params: Record<string, unknown> = { ...email.params, ...ENV };
  const fromBrevo = !!email.templateId && !email.brevoUnreachable;
  return {
    ...transactionalRow(email),
    source: fromBrevo ? 'brevo' : 'repository',
    sourceNote: fromBrevo
      ? null
      : email.brevoUnreachable
        ? "Brevo could not be read (it answered 503): this is the template's source in the backend repository."
        : 'The template is not created in Brevo yet: this is its source in the backend repository.',
    // The subject is set in Brevo: unknown from the repository's source.
    subject: fromBrevo ? email.subject : null,
    previewText: email.previewText,
    html: mockTransactionalEmailHtml({
      title: email.subject,
      previewText: email.previewText,
      heading: email.heading,
      paragraphs: email.paragraphs,
      button: email.button && { text: email.button.text, href: String(params[email.button.param]) },
    }),
    params,
  };
};

/** The e-mail rendered with sample values, or null for an unknown template. */
export function adminEmailPreview(templateName: string): AdminEmailPreview | null {
  const transactional = TRANSACTIONAL.find((email) => email.templateName === templateName);
  if (transactional) return transactionalPreview(transactional);
  if (templateName === EMAIL_VERIFICATION.templateName)
    return {
      ...EMAIL_VERIFICATION,
      source: 'repository',
      sourceNote: 'The template is not created in Brevo, and the repository has no source for it: nothing to show.',
      subject: null,
      previewText: null,
      html: null,
      params: { ...ENV },
    };
  return null;
}
