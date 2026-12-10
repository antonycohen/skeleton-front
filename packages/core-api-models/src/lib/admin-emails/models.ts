import * as z from 'zod';

/*
 * Every e-mail the backend sends, back office (`/api/v1/admin/emails`, super admin): the
 * transactional ones (welcome, password reset, invitations, single sign-on and SCIM alerts…), each
 * with its Brevo template and a preview rendered with sample values.
 *
 * The nullability follows the backend contract field by field: these endpoints take no `fields`
 * selection, so every declared field is always sent.
 *
 * A preview's `params` are kept as the backend sends them: the endpoint does not camel-case their
 * keys (see `ADMIN_EMAIL_OPAQUE_KEYS`), so they read as the templates name them (`resetLink`).
 */

/**
 * What the e-mail is about, in the order the list shows them. The pages read a category they do not
 * know (one a newer backend adds) as it is, after these.
 */
export const adminEmailCategoryEnum = z.enum(['account', 'workspace', 'security']);
export type AdminEmailCategory = z.infer<typeof adminEmailCategoryEnum>;

/**
 * The keys whose value the endpoint passes on as received: a preview's template parameters, named
 * as the templates read them (`resetLink`, `organizationName`).
 */
export const ADMIN_EMAIL_OPAQUE_KEYS: ReadonlySet<string> = new Set(['params']);

/** `GET /admin/emails`: an e-mail the backend sends. */
export const adminEmailSchema = z.object({
  /** Stable, in the paths: the Brevo template's name, `password-reset`, `organization-invitation`. */
  templateName: z.string(),
  /** `Password reset`. */
  title: z.string(),
  category: z.string(),
  /** Who gets it, in words. */
  recipient: z.string(),
  /** What makes the backend send it, in words. */
  trigger: z.string(),
  /**
   * The subject when the code knows it, as written (it may read a parameter:
   * `{{ params.organizationName }} invited you`); null when it is set in Brevo.
   */
  subject: z.string().nullable(),
  /** The Brevo template id configured on the server; null while the template is not created in Brevo. */
  templateId: z.string().nullable(),
});
export type AdminEmail = z.infer<typeof adminEmailSchema>;

/**
 * Where the previewed template comes from: `brevo`, the template as stored in Brevo (what is really
 * sent); `repository`, its source file in the backend repository (not in Brevo yet, or Brevo could
 * not be read: `sourceNote` says which).
 */
export const adminEmailPreviewSourceEnum = z.enum(['brevo', 'repository']);
export type AdminEmailPreviewSource = z.infer<typeof adminEmailPreviewSourceEnum>;

/** `GET /admin/emails/{templateName}/preview`: the e-mail rendered with sample values. */
export const adminEmailPreviewSchema = z.object({
  templateName: z.string(),
  title: z.string(),
  category: z.string(),
  recipient: z.string(),
  trigger: z.string(),
  templateId: z.string().nullable(),
  source: adminEmailPreviewSourceEnum,
  /** Why the repository's source is shown rather than Brevo's template, or a warning from Brevo. */
  sourceNote: z.string().nullable(),
  /** Rendered with the sample values; null when unknown (a transactional e-mail from the repository). */
  subject: z.string().nullable(),
  /** The line an inbox shows after the subject; null when the template has none, or nothing is shown. */
  previewText: z.string().nullable(),
  /**
   * The whole document: shown in a sandboxed frame, never in the page. Null when there is nothing to
   * show: neither a Brevo template nor a source in the repository (`sourceNote` says so).
   */
  html: z.string().nullable(),
  /** The sample values it was rendered with, named as the templates read them (`resetLink`), as received. */
  params: z.record(z.string(), z.unknown()),
});
export type AdminEmailPreview = z.infer<typeof adminEmailPreviewSchema>;
