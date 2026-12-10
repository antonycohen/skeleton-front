import { useGetScimSettings, useGetScimTokens } from '@skeleton/core-api';
import { SCIM_TOKENS_MAX } from '@skeleton/core-api-models';
import { useTranslation } from '@skeleton/core-translations';
import { BadgeStatus, Skeleton } from '@skeleton/web-components';
import { format } from 'date-fns';
import { formatTimeAgo } from '../../../../../utils/format-time-ago';
import { StateRow } from './state-row';

/**
 * Where the workspace stands with SCIM provisioning, read-only: whether it is on, the members and
 * groups its directory manages, and the tokens with their last use. Never a token's value: the list
 * carries none, and the back office never asks for one.
 */
export const OrganizationScimState = ({ organizationId }: { organizationId: string }) => {
  const { t, intl } = useTranslation();
  const {
    data: settings,
    isLoading: areSettingsLoading,
    error: settingsError,
  } = useGetScimSettings({
    organizationId,
    fields: {
      id: null,
      enabled: null,
      lastRequestAt: null,
      managedUserCount: null,
      deactivatedUserCount: null,
      groupCount: null,
    },
  });

  // Only once the settings answered: the tokens follow the same gates (403, 404)
  const { data: tokensPage } = useGetScimTokens(
    {
      staticParams: { organizationId },
      offset: 0,
      limit: SCIM_TOKENS_MAX,
      fields: { id: null, createdAt: null, lastUsedAt: null, lastUsedIp: null, unused: null },
    },
    { enabled: !!settings },
  );

  if (areSettingsLoading) {
    return <Skeleton className="h-16 w-full rounded-xl" />;
  }

  // 404: single sign-on is off (or not entitled), so SCIM cannot be either. 403: the account lacks
  // the super-admin grant.
  if (settingsError || !settings) {
    return (
      <div className="flex flex-col border-t pt-2">
        <StateRow label={t('adminOrganizations.scim.title')}>
          {settingsError?.httpCode === 404
            ? t('adminOrganizations.scim.unavailable')
            : settingsError?.httpCode === 403
              ? t('adminOrganizations.scim.forbidden')
              : t('adminOrganizations.scim.readError', { error: settingsError?.error ?? '' }).trim()}
        </StateRow>
      </div>
    );
  }

  const tokens = tokensPage?.data ?? [];

  return (
    <div className="flex flex-col border-t pt-2">
      <StateRow label={t('adminOrganizations.scim.title')}>
        {settings.enabled ? (
          <BadgeStatus variant="green">{t('adminOrganizations.scim.enabled')}</BadgeStatus>
        ) : (
          <BadgeStatus variant="yellow">{t('adminOrganizations.scim.off')}</BadgeStatus>
        )}
      </StateRow>
      <StateRow label={t('adminOrganizations.scim.lastRequest')}>
        {settings.lastRequestAt
          ? formatTimeAgo(intl, settings.lastRequestAt)
          : t('adminOrganizations.scim.never')}
      </StateRow>
      <StateRow label={t('adminOrganizations.scim.managedUsers')}>
        {t('adminOrganizations.scim.managedUsersValue', {
          count: settings.managedUserCount ?? 0,
          deactivated: settings.deactivatedUserCount ?? 0,
        })}
      </StateRow>
      <StateRow label={t('adminOrganizations.scim.groups')}>
        {t('adminOrganizations.scim.groupsValue', { count: settings.groupCount ?? 0 })}
      </StateRow>
      <StateRow label={t('adminOrganizations.scim.tokens')}>
        {tokens.length === 0 ? (
          t('adminOrganizations.scim.noToken')
        ) : (
          <ul className="flex flex-col gap-1">
            {tokens.map((token) => {
              const created = token.createdAt ? format(new Date(token.createdAt), 'dd/MM/yyyy') : '-';
              const use = token.lastUsedAt
                ? token.lastUsedIp
                  ? t('adminOrganizations.scim.tokenLastUsedFrom', {
                      when: formatTimeAgo(intl, token.lastUsedAt),
                      ip: token.lastUsedIp,
                    })
                  : t('adminOrganizations.scim.tokenLastUsed', {
                      when: formatTimeAgo(intl, token.lastUsedAt),
                    })
                : t('adminOrganizations.scim.tokenNeverUsed');
              return (
                <li key={token.id}>
                  {[
                    t('adminOrganizations.scim.tokenCreated', { date: created }),
                    use,
                    token.unused ? t('adminOrganizations.scim.tokenUnused') : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </li>
              );
            })}
          </ul>
        )}
      </StateRow>
    </div>
  );
};
