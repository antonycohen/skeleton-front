import { ActivityIcon, HistoryIcon, SlidersHorizontalIcon, WorkflowIcon } from 'lucide-react';
import { useTranslation } from '@skeleton/core-translations';

/** LLM observability: what ran, on which model, at what cost. */
export const useAiNavigation = () => {
  const { t } = useTranslation();

  return [
    {
      title: t('navigation.admin.llmRuns'),
      icon: ActivityIcon,
      url: '/llm/runs',
    },
    {
      title: t('navigation.admin.agentRuns'),
      icon: WorkflowIcon,
      url: '/llm/agent-runs',
    },
    {
      title: t('navigation.admin.llmConfiguration'),
      icon: SlidersHorizontalIcon,
      url: '/llm/config',
    },
    {
      title: t('navigation.admin.intentVersions'),
      icon: HistoryIcon,
      url: '/llm/intents',
    },
  ];
};
