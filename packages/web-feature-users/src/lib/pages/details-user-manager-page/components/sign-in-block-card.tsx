import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useGetOrganizationById } from '@skeleton/core-api';
import type { ReadUser } from '@skeleton/core-api-models';
import { useTranslation } from '@skeleton/core-translations';
import {
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@skeleton/web-components';
import { LiftUserSignInBlockModal } from '../modals/lift-user-sign-in-block-modal';

type SignInBlockCardProps = {
  user: ReadUser;
  formatDate: (value: string | null | undefined) => string;
};

/**
 * The account-wide sign-in block a workspace's directory set when it deprovisioned the person, and
 * its lift. Rendered only while the account carries one.
 */
export function SignInBlockCard({ user, formatDate }: SignInBlockCardProps) {
  const { t } = useTranslation();
  const [isLiftOpen, setIsLiftOpen] = useState(false);
  const blockedBy = user.signInBlockedBy;

  const { data: workspace } = useGetOrganizationById(
    { id: blockedBy ?? '', fields: { id: null, name: null } },
    { enabled: !!blockedBy },
  );

  const workspaceLabel =
    workspace?.name ?? blockedBy ?? t('adminUsers.signInBlock.unknownWorkspace');

  return (
    <Card className="border-destructive">
      <CardHeader>
        <CardTitle className="text-destructive">{t('adminUsers.signInBlock.title')}</CardTitle>
        <CardDescription>{t('adminUsers.signInBlock.description')}</CardDescription>
        <CardAction>
          <Button type="button" variant="destructive" onClick={() => setIsLiftOpen(true)}>
            {t('adminUsers.signInBlock.lift')}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
          <div className="flex flex-col gap-1 py-2">
            <span className="text-muted-foreground label-sm">
              {t('adminUsers.signInBlock.since')}
            </span>
            <span className="body text-foreground">{formatDate(user.signInBlockedAt)}</span>
          </div>
          <div className="flex flex-col gap-1 py-2">
            <span className="text-muted-foreground label-sm">
              {t('adminUsers.signInBlock.by')}
            </span>
            <span className="body text-foreground break-words">
              {blockedBy ? (
                <Link to={`/workspaces/${blockedBy}`} className="underline underline-offset-4">
                  {workspaceLabel}
                </Link>
              ) : (
                '-'
              )}
            </span>
          </div>
        </div>
      </CardContent>

      {isLiftOpen && (
        <LiftUserSignInBlockModal
          open
          onOpenChange={setIsLiftOpen}
          user={user}
          blockedByLabel={workspaceLabel}
        />
      )}
    </Card>
  );
}
