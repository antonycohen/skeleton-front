import { MailIcon, TagIcon } from 'lucide-react';
import { useTranslation } from '@skeleton/core-translations';
import type { NavigationItems } from '../navigation/navigation-items';

/** What the platform sends and sells: its e-mails, and its plans. */
export const usePlatformNavigation = (): NavigationItems => {
  const { t } = useTranslation();

  return [
    {
      // Every e-mail the backend sends, each with its preview.
      title: t('navigation.admin.emailTemplates'),
      icon: MailIcon,
      url: '/emails',
    },
    {
      title: t('navigation.admin.productGroups'),
      icon: TagIcon,
      url: '/payment/product-groups',
    },
  ];
};
