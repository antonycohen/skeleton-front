import { LayoutGridIcon, UsersIcon } from 'lucide-react';
import { useTranslation } from '@skeleton/core-translations';
import type { NavigationItems } from '../navigation/navigation-items';

/** Who uses the product: the workspaces, and their users. */
export const useCustomersNavigation = (): NavigationItems => {
  const { t } = useTranslation();

  return [
    {
      title: t('navigation.admin.workspaces'),
      icon: LayoutGridIcon,
      url: '/workspaces',
    },
    {
      title: t('navigation.admin.users'),
      icon: UsersIcon,
      url: '/users',
    },
  ];
};
