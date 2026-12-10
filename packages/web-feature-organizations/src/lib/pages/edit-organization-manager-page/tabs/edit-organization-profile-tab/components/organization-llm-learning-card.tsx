import { useState } from 'react';
import { useTranslation } from '@skeleton/core-translations';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Label,
  Switch,
} from '@skeleton/web-components';
import { OrganizationLlmLearningOptOutModal } from './organization-llm-learning-opt-out-modal';

type OrganizationLlmLearningCardProps = {
  className?: string;
  organizationId: string;
  llmLearningOptOut: boolean | null | undefined;
  /** The opt-out could not be read: the switch stays off limits. */
  unavailable?: boolean;
};

/**
 * Back-office switch of a workspace's LLM learning opt-out. Support turns it on at the customer's
 * request; the runs stay recorded, they are only kept out of learning.
 */
export const OrganizationLlmLearningCard = ({
  className,
  organizationId,
  llmLearningOptOut,
  unavailable = false,
}: OrganizationLlmLearningCardProps) => {
  const { t } = useTranslation();
  // The state the open dialog is about to apply, `null` while it is closed
  const [pendingOptOut, setPendingOptOut] = useState<boolean | null>(null);

  return (
    <>
      <Card className={className}>
        <CardHeader>
          <CardTitle>{t('adminOrganizations.llmLearning.title')}</CardTitle>
          <CardDescription>
            {t('adminOrganizations.llmLearning.description')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col gap-1">
              <Label htmlFor="organization-llm-learning-opt-out" className="label">
                {t('adminOrganizations.llmLearning.label')}
              </Label>
              <span className="body text-muted-foreground">
                {unavailable
                  ? t('adminOrganizations.llmLearning.loadError')
                  : llmLearningOptOut == null
                    ? t('adminOrganizations.llmLearning.hintUnknown')
                    : llmLearningOptOut
                      ? t('adminOrganizations.llmLearning.hintOptedOut')
                      : t('adminOrganizations.llmLearning.hintOptedIn')}
              </span>
            </div>
            <Switch
              id="organization-llm-learning-opt-out"
              checked={llmLearningOptOut ?? false}
              disabled={unavailable || llmLearningOptOut == null}
              onCheckedChange={(checked) => setPendingOptOut(checked)}
            />
          </div>
        </CardContent>
      </Card>

      {pendingOptOut !== null && (
        <OrganizationLlmLearningOptOutModal
          open
          onOpenChange={(open) => !open && setPendingOptOut(null)}
          organizationId={organizationId}
          optedOut={pendingOptOut}
        />
      )}
    </>
  );
};
