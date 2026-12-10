import { AdminEmail, AdminEmailCategory, adminEmailCategoryEnum } from '@skeleton/core-api-models';

/** The categories the pages know, in the order the API sorts them and the list shows them. */
export const EMAIL_CATEGORIES: readonly string[] = adminEmailCategoryEnum.options;

/** Translation keys of the categories the pages know. */
const EMAIL_CATEGORY_LABEL_KEYS: Record<AdminEmailCategory, string> = {
  account: 'adminEmails.category.account',
  workspace: 'adminEmails.category.workspace',
  security: 'adminEmails.category.security',
};

/** A category's translation key; null for one a newer backend adds, shown as it is. */
export const emailCategoryLabelKey = (category: string): string | null =>
  (EMAIL_CATEGORY_LABEL_KEYS as Record<string, string>)[category] ?? null;

/** The list's categories: the known ones in their order, then any other the e-mails carry, as they come. */
export function emailCategories(emails: readonly Pick<AdminEmail, 'category'>[]): string[] {
  const others = emails
    .map((email) => email.category)
    .filter((category, index, all) => !EMAIL_CATEGORIES.includes(category) && all.indexOf(category) === index);
  return [...EMAIL_CATEGORIES, ...others];
}

/** A category read from the address: one of the given ones, or none. */
export const toEmailCategory = (
  value: string | null | undefined,
  categories: readonly string[] = EMAIL_CATEGORIES,
): string | undefined => categories.find((category) => category === value);

/** Every e-mail the backend sends, with the category filter in the address (`?category=security`). */
export function emailsPath(filters: { category?: string } = {}): string {
  return filters.category ? `/emails?category=${encodeURIComponent(filters.category)}` : '/emails';
}

/** An e-mail's preview with sample values, by its template's name. */
export const emailPreviewPath = (templateName: string) => `/emails/${encodeURIComponent(templateName)}`;

/** Whether the e-mail's title or template name holds the typed term (case ignored); every one for none. */
export function matchesEmailSearch(email: Pick<AdminEmail, 'title' | 'templateName'>, term: string): boolean {
  const needle = term.trim().toLowerCase();
  if (!needle) return true;
  return email.title.toLowerCase().includes(needle) || email.templateName.toLowerCase().includes(needle);
}

/** A template parameter's value as shown: strings as they are, numbers, `true` / `false`, `null`, objects as JSON. */
export function emailParamText(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'string') return value;
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}
