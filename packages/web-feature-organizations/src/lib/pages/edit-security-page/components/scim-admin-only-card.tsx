import {
  Alert,
  AlertDescription,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@skeleton/web-components';
import { ScimWorkspaceStatus } from '@skeleton/core-api-models';
import { useTranslation } from '@skeleton/core-translations';
import { InfoIcon } from 'lucide-react';

type StateCopy = {
  labelKey: string;
  variant: 'secondary' | 'success';
  descriptionKey: string;
};

/** The one word and one sentence a member gets per state; nothing about the tokens or the directory. */
export const SCIM_STATE_COPY: Record<ScimWorkspaceStatus, StateCopy> = {
  disabled: {
    labelKey: 'security.scim.off',
    variant: 'secondary',
    descriptionKey: 'security.scim.memberState.disabled',
  },
  enabled: {
    labelKey: 'security.scim.on',
    variant: 'success',
    descriptionKey: 'security.scim.memberState.enabled',
  },
};

export type ScimAdminOnlyCardProps = {
  /** `organization.scimStatus`; `null` while unknown. */
  status: ScimWorkspaceStatus | null;
};

/**
 * What an editor or a viewer sees of SCIM provisioning: whether it is on, and nothing else. The API
 * reserves every SCIM read to the workspace's admins (403); the state comes off the organization,
 * as for single sign-on. No token action, no request of its own.
 */
export function ScimAdminOnlyCard({ status }: ScimAdminOnlyCardProps) {
  const { t } = useTranslation();
  const copy = status ? SCIM_STATE_COPY[status] : null;
  return (
    <Card>
      <CardHeader>
        <CardTitle size="lg">{t('security.scim.title')}</CardTitle>
        <CardDescription>{t('security.scim.adminOnly.description')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {copy && (
          <div className="flex items-start gap-3">
            <Badge variant={copy.variant} className="mt-0.5 shrink-0">
              {t(copy.labelKey)}
            </Badge>
            <span className="body text-muted-foreground">{t(copy.descriptionKey)}</span>
          </div>
        )}
        <Alert>
          <InfoIcon />
          <AlertDescription>{t('security.adminOnly')}</AlertDescription>
        </Alert>
      </CardContent>
    </Card>
  );
}
