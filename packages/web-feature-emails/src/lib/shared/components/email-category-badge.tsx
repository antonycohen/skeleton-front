import { useTranslation } from '@skeleton/core-translations';
import { BadgeStatus } from '@skeleton/web-components';
import { emailCategoryLabelKey } from '../email-format';

/** A category's name: translated when the pages know it, as the API sends it otherwise. */
export function useEmailCategoryLabel(): (category: string) => string {
  const { t } = useTranslation();
  return (category: string) => {
    const key = emailCategoryLabelKey(category);
    return key ? t(key) : category;
  };
}

/** What the e-mail is about: a plain tag. */
export function EmailCategoryBadge({ category }: { category: string }) {
  const label = useEmailCategoryLabel();
  return (
    <BadgeStatus variant="neutral" dot={false}>
      {label(category)}
    </BadgeStatus>
  );
}
