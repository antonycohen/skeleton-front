import { useState } from 'react';
import { useGetOrganizationTermsDetails } from '@skeleton/core-api';
import { ReadOrganizationTerms, ReadTermsAcceptance, ReadTermsUser, userDisplayName } from '@skeleton/core-api-models';
import { useTranslation } from '@skeleton/core-translations';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Label,
  Skeleton,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@skeleton/web-components';
import { formatTermsVersions, TermsDocumentList } from '../../../../../components/terms/terms-documents';
import { OrganizationTermsExemptionModal } from './organization-terms-exemption-modal';
import { StateRow } from './state-row';
import { formatDateTime } from './format-date-time';

/**
 * How the card names an account. An erased account keeps its id but has no name nor e-mail left, and an
 * account that no longer exists has no user at all: both read "Deleted user" (`deletedUserLabel`, the screen's
 * translation), never an empty cell.
 */
export const termsUserLabel = (user: ReadTermsUser | null | undefined, deletedUserLabel?: string): string =>
  userDisplayName(user ?? {}, deletedUserLabel);

/** How many acceptances the API gives at most: the latest ones. */
const ACCEPTANCES_SHOWN = 50;

/** The latest first, whatever order the API gave; an acceptance without a date goes last. */
export const latestAcceptancesFirst = (acceptances: ReadTermsAcceptance[]): ReadTermsAcceptance[] =>
  [...acceptances].sort((a, b) => {
    const at = (acceptance: ReadTermsAcceptance) =>
      acceptance.acceptedAt ? new Date(acceptance.acceptedAt).getTime() : Number.NEGATIVE_INFINITY;
    return at(b) - at(a) || 0;
  });

type OrganizationTermsCardProps = {
  className?: string;
  organizationId: string;
};

/**
 * The workspace's terms, for support: the current versions, whether the workspace
 * accepted them, every acceptance recorded (when, by whom, which versions), and the exemption that
 * hides the prompt for a workspace whose contract is signed separately, with who set it, when and why.
 * Nothing is stated before the terms are in.
 */
export const OrganizationTermsCard = ({ className, organizationId }: OrganizationTermsCardProps) => {
  const { t } = useTranslation();
  const { data, isPending, isError } = useGetOrganizationTermsDetails(organizationId);
  const terms = data?.terms ?? null;
  // The state the open dialog is about to apply, `null` while it is closed
  const [pendingExempt, setPendingExempt] = useState<boolean | null>(null);

  return (
    <>
      <Card className={className}>
        <CardHeader>
          <CardTitle>{t('adminOrganizations.terms.title')}</CardTitle>
          <CardDescription>{t('adminOrganizations.terms.description')}</CardDescription>
        </CardHeader>
        <CardContent>
          {isPending ? (
            <div className="flex flex-col gap-3" aria-busy="true" aria-label={t('adminOrganizations.terms.loading')}>
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-2/3" />
            </div>
          ) : isError || !terms ? (
            <p className="body text-muted-foreground">{t('adminOrganizations.terms.loadError')}</p>
          ) : (
            <TermsState terms={terms} onSwitch={setPendingExempt} />
          )}
        </CardContent>
      </Card>

      {pendingExempt !== null && (
        <OrganizationTermsExemptionModal
          onClose={() => setPendingExempt(null)}
          organizationId={organizationId}
          exempt={pendingExempt}
          currentReason={terms?.exemption?.reason}
        />
      )}
    </>
  );
};

const TermsState = ({
  terms,
  onSwitch,
}: {
  terms: ReadOrganizationTerms;
  onSwitch: (exempt: boolean) => void;
}) => {
  const { t, intl } = useTranslation();
  const deletedUser = t('common.deletedUser');
  const exemption = terms.exemption;
  // Who changed the exemption, and when: an account, or the system when no account is recorded
  const exemptionChange = (change: NonNullable<ReadOrganizationTerms['exemption']>) => ({
    user: change.changedById ? termsUserLabel(change.changedBy, deletedUser) : t('adminOrganizations.terms.exemption.system'),
    date: formatDateTime(intl, change.changedAt),
  });
  const acceptances = latestAcceptancesFirst(terms.acceptances ?? []);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col">
        <StateRow label={t('adminOrganizations.terms.currentVersions')}>
          <TermsDocumentList documents={terms.documents} className="min-w-72 text-left" />
        </StateRow>
        <StateRow label={t('adminOrganizations.terms.accepted')}>
          {terms.accepted ? (
            <Badge variant="outline">
              {t('adminOrganizations.terms.acceptedOn', { date: formatDateTime(intl, terms.acceptedAt) })}
            </Badge>
          ) : (
            <Badge variant="outline">{t('adminOrganizations.terms.notAccepted')}</Badge>
          )}
        </StateRow>
        <StateRow label={t('adminOrganizations.terms.prompt')}>
          {terms.accepted
            ? t('adminOrganizations.terms.promptNotShown')
            : terms.promptHidden
              ? t('adminOrganizations.terms.promptHidden')
              : t('adminOrganizations.terms.promptShown')}
        </StateRow>
      </div>

      <div className="flex flex-col gap-2">
        <span className="label">{t('adminOrganizations.terms.acceptances')}</span>
        {terms.acceptances === null ? (
          <p className="body text-muted-foreground">{t('adminOrganizations.terms.historyStaffOnly')}</p>
        ) : acceptances.length === 0 ? (
          <p className="body text-muted-foreground">{t('adminOrganizations.terms.noAcceptance')}</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('adminOrganizations.terms.columns.date')}</TableHead>
                <TableHead>{t('adminOrganizations.terms.columns.acceptedBy')}</TableHead>
                <TableHead>{t('adminOrganizations.terms.columns.versions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {acceptances.map((acceptance, index) => (
                // The position makes a key of a row the API sent without an id
                <TableRow key={acceptance.id ?? `acceptance-${index}`}>
                  <TableCell className="whitespace-nowrap">{formatDateTime(intl, acceptance.acceptedAt)}</TableCell>
                  <TableCell>
                    {termsUserLabel(acceptance.user, deletedUser)}
                    {acceptance.user?.email && termsUserLabel(acceptance.user, deletedUser) !== acceptance.user.email && (
                      <span className="block body-sm text-muted-foreground">{acceptance.user.email}</span>
                    )}
                  </TableCell>
                  <TableCell>{formatTermsVersions(t, acceptance.documents)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {acceptances.length >= ACCEPTANCES_SHOWN && (
          <p className="body-sm text-muted-foreground">
            {t('adminOrganizations.terms.latestShown', { count: ACCEPTANCES_SHOWN })}
          </p>
        )}
      </div>

      <div className="flex items-start justify-between gap-4 border-t pt-6">
        <div className="flex flex-col gap-1">
          <Label htmlFor="organization-terms-exemption" className="label">
            {t('adminOrganizations.terms.exemption.label')}
          </Label>
          <span className="body text-muted-foreground">{t('adminOrganizations.terms.exemption.help')}</span>
          {exemption && (
            <span className="body text-muted-foreground">
              {exemption.exempt
                ? t('adminOrganizations.terms.exemption.set', exemptionChange(exemption))
                : t('adminOrganizations.terms.exemption.cleared', exemptionChange(exemption))}
              {exemption.reason ? ` — ${exemption.reason}` : ''}
            </span>
          )}
        </div>
        <Switch
          id="organization-terms-exemption"
          checked={terms.promptHidden}
          onCheckedChange={(checked) => onSwitch(checked)}
        />
      </div>
    </div>
  );
};
