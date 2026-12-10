import { ActivityIcon, SlidersHorizontalIcon } from 'lucide-react';
import { useTranslation } from '@skeleton/core-translations';
import type { NavigationItems } from '../navigation/navigation-items';

/**
 * LLM observability: what ran, on which model, at what cost; and how it is configured. Each item
 * opens and closes its menus (its own url is not followed).
 */
export const useAiNavigation = (): NavigationItems => {
  const { t } = useTranslation();

  return [
    {
      title: t('navigation.admin.runs'),
      icon: ActivityIcon,
      url: '/llm/runs',
      items: [
        { title: t('navigation.admin.llmRuns'), url: '/llm/runs' },
        { title: t('navigation.admin.agentRuns'), url: '/llm/agent-runs' },
      ],
    },
    {
      title: t('navigation.admin.configuration'),
      icon: SlidersHorizontalIcon,
      url: '/llm/config',
      items: [
        { title: t('navigation.admin.profilesIntents'), url: '/llm/config' },
        { title: t('navigation.admin.intentVersions'), url: '/llm/intents' },
      ],
    },
  ];
};
