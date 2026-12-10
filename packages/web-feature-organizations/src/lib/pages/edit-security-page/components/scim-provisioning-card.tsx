import { useState } from 'react';
import {
  useGetScimSettings,
  useGetScimTokens,
  useRevokeScimToken,
} from '@skeleton/core-api';
import {
  ReadScimToken,
  SCIM_TOKENS_MAX,
  ScimPrerequisite,
} from '@skeleton/core-api-models';
import { useTranslation } from '@skeleton/core-translations';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CopyButton,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Label,
  Skeleton,
  Switch,
} from '@skeleton/web-components';
import { InfoIcon, PlusIcon, CircleAlertIcon } from 'lucide-react';
import { toast } from 'sonner';
import { ScimEnablementModal } from '../../../modals/scim-enablement-modal';
import { GenerateScimTokenModal } from '../modals/generate-scim-token-modal';
import { RevokeScimTokenModal } from '../modals/revoke-scim-token-modal';
import {
  SECURITY_CARD_ANCHORS,
  SecurityCardAnchor,
} from '../security-card-anchors';
import { CardAnchorLink } from './card-anchor-link';
import { formatDate } from '../format-date';
import { formatTimeAgo } from '../../../utils/format-time-ago';
import { ScimTokensTable } from './scim-tokens-table';
import { ScimGroupMappings } from './scim-group-mappings';

/** What each unmet prerequisite asks of the admin (translation keys), and the card above where it is done. */
const PREREQUISITES: Record<
  ScimPrerequisite,
  { labelKey: string; anchor: SecurityCardAnchor; linkLabelKey: string }
> = {
  no_verified_domain: {
    labelKey: 'security.scim.prerequisites.noVerifiedDomain',
    anchor: SECURITY_CARD_ANCHORS.ssoVerifiedDomains,
    linkLabelKey: 'security.scim.prerequisites.goToDomains',
  },
  connection_not_enabled: {
    labelKey: 'security.scim.prerequisites.connectionNotEnabled',
    anchor: SECURITY_CARD_ANCHORS.ssoStatus,
    linkLabelKey: 'security.scim.prerequisites.goToStatus',
  },
};

export type ScimProvisioningCardProps = {
  organizationId: string;
  /**
   * Whether the connection still creates accounts at first sign-in; `undefined` while there is no
   * connection. On, next to SCIM, the card suggests switching it off.
   */
  jitEnabled?: boolean | null;
};

/**
 * SCIM provisioning: whether the identity provider may manage the workspace's members, the address
 * it calls, and the tokens it calls with. Rendered for the workspace's admins only (the API refuses
 * everyone else every read), inside the single sign-on section.
 */
export function ScimProvisioningCard({
  organizationId,
  jitEnabled,
}: ScimProvisioningCardProps) {
  const { t, intl } = useTranslation();
  // The state the confirmation dialog is about to apply, `null` while it is closed.
  const [pendingEnabled, setPendingEnabled] = useState<boolean | null>(null);
  const [isGenerateOpen, setIsGenerateOpen] = useState(false);
  const [tokenToRevoke, setTokenToRevoke] = useState<ReadScimToken | null>(
    null,
  );

  const {
    data: settings,
    isLoading: areSettingsLoading,
    error: settingsError,
  } = useGetScimSettings({
    organizationId,
    fields: {
      id: null,
      enabled: null,
      baseUrl: null,
      unmetPrerequisites: null,
      lastRequestAt: null,
    },
  });

  const {
    data: tokensPage,
    isLoading: areTokensLoading,
    error: tokensError,
  } = useGetScimTokens({
    staticParams: { organizationId },
    offset: 0,
    limit: SCIM_TOKENS_MAX,
    fields: {
      id: null,
      createdAt: null,
      createdBy: { fields: { id: null, firstName: null, lastName: null, email: null } },
      lastUsedAt: null,
      lastUsedIp: null,
      unused: null,
    },
  });

  const revokeToken = useRevokeScimToken({
    onSuccess: () => {
      setTokenToRevoke(null);
      toast.success(t('security.scim.revoke.success'));
    },
    onError: (error) => {
      setTokenToRevoke(null);
      toast.error(error.error);
    },
  });

  const enabled = settings?.enabled ?? false;
  const unmetPrerequisites = settings?.unmetPrerequisites ?? [];
  const tokens = tokensPage?.data ?? [];
  const hasRoomForToken = tokens.length < SCIM_TOKENS_MAX;
  // Switching on is what the prerequisites gate; switching off never is.
  const canToggle = !!settings && (enabled || unmetPrerequisites.length === 0);
  const loadError = settingsError?.error ?? tokensError?.error ?? null;

  return (
    <Card id={SECURITY_CARD_ANCHORS.scimProvisioning} tabIndex={-1}>
      <CardHeader>
        <div className="flex items-center gap-3">
          <CardTitle size="lg">{t('security.scim.title')}</CardTitle>
          {settings && (
            <Badge variant={enabled ? 'success' : 'secondary'}>
              {enabled ? t('security.scim.on') : t('security.scim.off')}
            </Badge>
          )}
        </div>
        <CardDescription>{t('security.scim.description')}</CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-6">
        {loadError && (
          <Alert variant="destructive">
            <CircleAlertIcon />
            <AlertDescription>
              {t('security.scim.loadError', { error: loadError })}
            </AlertDescription>
          </Alert>
        )}

        {areSettingsLoading ? (
          <Skeleton className="h-32 w-full rounded-xl" />
        ) : (
          settings && (
            <>
              {unmetPrerequisites.length > 0 && (
                <Alert variant={enabled ? 'destructive' : 'important'}>
                  {enabled ? <CircleAlertIcon /> : <InfoIcon />}
                  <AlertTitle>
                    {enabled
                      ? t('security.scim.prerequisites.blockingTitle')
                      : t('security.scim.prerequisites.beforeTitle')}
                  </AlertTitle>
                  <AlertDescription>
                    <ul className="flex flex-col gap-1">
                      {unmetPrerequisites.map((prerequisite) => {
                        const copy = PREREQUISITES[prerequisite];
                        return (
                          <li key={prerequisite}>
                            {copy ? (
                              <span>
                                {t(copy.labelKey)}{' '}
                                <CardAnchorLink anchor={copy.anchor}>
                                  {t(copy.linkLabelKey)}
                                </CardAnchorLink>
                              </span>
                            ) : (
                              prerequisite
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}

              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-col">
                  <Label htmlFor="scim-enabled" className="title-dense">
                    {t('security.scim.switchLabel')}
                  </Label>
                  <span className="body text-muted-foreground">
                    {enabled
                      ? settings.lastRequestAt
                        ? t('security.scim.onLastRequest', {
                            when: formatTimeAgo(intl, settings.lastRequestAt),
                          })
                        : t('security.scim.onNeverCalled')
                      : t('security.scim.offRefused')}
                  </span>
                </div>
                <Switch
                  id="scim-enabled"
                  checked={enabled}
                  disabled={!canToggle}
                  onCheckedChange={setPendingEnabled}
                />
              </div>

              {enabled && jitEnabled && (
                <Alert>
                  <InfoIcon />
                  <AlertDescription>
                    <span>
                      {t('security.scim.jitHint')}{' '}
                      <CardAnchorLink anchor={SECURITY_CARD_ANCHORS.ssoProvisioning}>
                        {t('security.scim.goToProvisioning')}
                      </CardAnchorLink>
                    </span>
                  </AlertDescription>
                </Alert>
              )}

              {settings.baseUrl && (
                <div className="flex flex-col gap-2">
                  <Label htmlFor="scim-base-url" className="title-dense">
                    {t('security.scim.baseUrl')}
                  </Label>
                  <InputGroup>
                    <InputGroupInput
                      id="scim-base-url"
                      readOnly
                      value={settings.baseUrl}
                      className="code"
                    />
                    <InputGroupAddon align="inline-end">
                      <CopyButton
                        value={settings.baseUrl}
                        toastMessage={t('security.scim.baseUrlCopied')}
                      />
                    </InputGroupAddon>
                  </InputGroup>
                </div>
              )}
            </>
          )
        )}

        <div className="flex flex-col gap-3 border-t pt-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <span className="title-md">{t('security.scim.tokens.title')}</span>
              <span className="body text-muted-foreground">
                {t('security.scim.tokens.rotationHint')}
              </span>
            </div>
            <Button
              type="button"
              variant="outline"
              className="shrink-0"
              disabled={areTokensLoading || !!tokensError || !hasRoomForToken}
              onClick={() => setIsGenerateOpen(true)}
            >
              <PlusIcon className="size-4" />
              {t('security.scim.tokens.generate')}
            </Button>
          </div>

          {!areTokensLoading && !hasRoomForToken && (
            <p className="body text-muted-foreground">
              {t('security.scim.tokens.full', { max: SCIM_TOKENS_MAX })}
            </p>
          )}

          {areTokensLoading ? (
            <Skeleton className="h-20 w-full rounded-xl" />
          ) : tokens.length === 0 ? (
            <p className="body text-muted-foreground">
              {t('security.scim.tokens.empty')}
            </p>
          ) : (
            <ScimTokensTable tokens={tokens} onRevoke={setTokenToRevoke} />
          )}
        </div>

        {/* Groups only reach the workspace while the directory may call it */}
        {enabled && <ScimGroupMappings organizationId={organizationId} />}
      </CardContent>

      {pendingEnabled !== null && (
        <ScimEnablementModal
          open
          onOpenChange={(open) => !open && setPendingEnabled(null)}
          organizationId={organizationId}
          enabled={pendingEnabled}
        />
      )}

      {/* Mounted only while open: the token it shows goes with it. */}
      {isGenerateOpen && (
        <GenerateScimTokenModal
          open
          onOpenChange={setIsGenerateOpen}
          organizationId={organizationId}
        />
      )}

      {tokenToRevoke && (
        <RevokeScimTokenModal
          open
          onOpenChange={(open) => !open && setTokenToRevoke(null)}
          createdOn={formatDate(tokenToRevoke.createdAt)}
          isUnused={tokenToRevoke.unused ?? false}
          isRevoking={revokeToken.isPending}
          onConfirm={() =>
            tokenToRevoke.id &&
            revokeToken.mutate({ organizationId, tokenId: tokenToRevoke.id })
          }
        />
      )}
    </Card>
  );
}
