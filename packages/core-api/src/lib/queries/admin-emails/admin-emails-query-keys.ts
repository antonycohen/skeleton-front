/**
 * The query keys of the back office's e-mails. Flat names, as the other admin hooks: invalidating one
 * name reaches every query under it.
 */
export const adminEmailsQueryKeys = {
  emails: () => ['admin-emails'] as const,
  /** Rendered with sample values only: one preview per template. */
  emailPreview: (templateName: string) =>
    ['admin-email-preview', templateName] as const,
};
