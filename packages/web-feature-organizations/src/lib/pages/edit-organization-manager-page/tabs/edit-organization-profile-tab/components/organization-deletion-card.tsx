import { toast } from 'sonner';
import { useCancelOrganizationDeletion, useGetWorkspaceDeletionProcess } from '@skeleton/core-api';
import { ReadWorkspaceArchiveModule, ReadWorkspaceDeletionProcess } from '@skeleton/core-api-models';
import { type TFunction, useTranslation } from '@skeleton/core-translations';
import {
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@skeleton/web-components';
import { formatDateTime } from './format-date-time';
import { StateRow } from './state-row';

/** The workspace's status; one this screen does not know shows as received, none as a dash. */
const workspaceStatusLabel = (t: TFunction, status: string | null | undefined) => {
  switch (status) {
    case 'active':
      return t('adminOrganizations.list.status.active');
    case 'deleted':
      return t('adminOrganizations.list.status.deleted');
    default:
      return status ?? '—';
  }
};

type BadgeVariant = 'secondary' | 'success' | 'destructive' | 'warning' | 'outline';

/** The badge of a status; one this screen does not know yet shows as the API wrote it. */
const statusBadge = (t: TFunction, status: string | null | undefined): { label: string; variant: BadgeVariant } => {
  switch (status) {
    case 'init':
      return { label: t('adminOrganizations.deletion.status.init'), variant: 'secondary' };
    case 'ongoing':
      return { label: t('adminOrganizations.deletion.status.ongoing'), variant: 'warning' };
    case 'finished':
      return { label: t('adminOrganizations.deletion.status.finished'), variant: 'success' };
    case 'error':
      return { label: t('adminOrganizations.deletion.status.error'), variant: 'destructive' };
    case 'expired':
      return { label: t('adminOrganizations.deletion.status.expired'), variant: 'outline' };
    default:
      return { label: status ?? t('adminOrganizations.deletion.status.unknown'), variant: 'outline' };
  }
};

const MODULE_BADGE: Record<string, 'secondary' | 'success' | 'destructive' | 'warning'> = {
  pending: 'secondary',
  running: 'warning',
  done: 'success',
  error: 'destructive',
};

type OrganizationDeletionCardProps = {
  className?: string;
  organizationId: string;
  /** `organization.deleteAt`: the date the deletion is due (set by the request), null when none is pending. */
  deleteAt: string | null | undefined;
  /** `organization.status`. */
  status: string | null | undefined;
};

/**
 * The workspace's deletion, for support: the date asked for, then, once due, the deletion process
 * (stop, delete, complete), each module's part with its error, and the step log. A deletion still pending can be
 * cancelled from here, as its admin can from the dashboard; the process itself cannot be changed: a failed one is
 * retried by the deletion task, less and less often if it keeps failing.
 */
export const OrganizationDeletionCard = ({ className, organizationId, deleteAt, status }: OrganizationDeletionCardProps) => {
  const { t, intl } = useTranslation();
  const { data: process, isPending, isError, error } = useGetWorkspaceDeletionProcess(organizationId);
  const noProcess = isError && error?.httpCode === 404;
  const cancelDeletion = useCancelOrganizationDeletion({
    onSuccess: () => toast.success(t('adminOrganizations.deletion.cancelled')),
    onError: () => toast.error(t('adminOrganizations.deletion.cancelFailed')),
  });
  // Asked for and not yet done: a deleted workspace has nothing left to cancel.
  const cancellable = !!deleteAt && status !== 'deleted';

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{t('adminOrganizations.deletion.title')}</CardTitle>
        <CardDescription>{t('adminOrganizations.deletion.description')}</CardDescription>
        {cancellable && (
          <CardAction>
            <Button
              variant="outline"
              size="sm"
              isLoading={cancelDeletion.isPending}
              onClick={() => cancelDeletion.mutate({ organizationId })}
            >
              {t('adminOrganizations.deletion.cancel')}
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div className="flex flex-col">
          <StateRow label={t('adminOrganizations.deletion.workspace')}>{workspaceStatusLabel(t, status)}</StateRow>
          <StateRow label={t('adminOrganizations.deletion.scheduledFor')}>{formatDateTime(intl, deleteAt)}</StateRow>
        </div>
        {isPending ? (
          <div className="flex flex-col gap-3" aria-busy="true" aria-label={t('adminOrganizations.deletion.loading')}>
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-5 w-full" />
          </div>
        ) : noProcess ? (
          <p className="body text-muted-foreground">
            {deleteAt ? t('adminOrganizations.deletion.notDue') : t('adminOrganizations.deletion.noneAsked')}
          </p>
        ) : isError || !process ? (
          <p className="body text-muted-foreground">{t('adminOrganizations.deletion.loadError')}</p>
        ) : (
          <DeletionProcessState process={process} />
        )}
      </CardContent>
    </Card>
  );
};

const DeletionProcessState = ({ process }: { process: ReadWorkspaceDeletionProcess }) => {
  const { t, intl } = useTranslation();
  const badge = statusBadge(t, process.status);
  const modules = process.steps ?? [];
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col">
        <StateRow label={t('adminOrganizations.deletion.process')}>
          <Badge variant={badge.variant}>{badge.label}</Badge>
        </StateRow>
        <StateRow label={t('adminOrganizations.deletion.step')}>{process.step ?? '—'}</StateRow>
        <StateRow label={t('adminOrganizations.deletion.attempts')}>{process.attempts ?? 0}</StateRow>
        <StateRow label={t('adminOrganizations.deletion.started')}>{formatDateTime(intl, process.startedAt)}</StateRow>
        <StateRow label={t('adminOrganizations.deletion.finished')}>{formatDateTime(intl, process.finishedAt)}</StateRow>
        {process.errorCode && (
          <StateRow label={t('adminOrganizations.deletion.error')}>
            {process.errorCode}
            {process.errorMessage ? `: ${process.errorMessage}` : ''}
          </StateRow>
        )}
      </div>
      {modules.length > 0 && (
        <Table aria-label={t('adminOrganizations.deletion.modules')}>
          <TableHeader>
            <TableRow>
              <TableHead>{t('adminOrganizations.deletion.columns.module')}</TableHead>
              <TableHead>{t('adminOrganizations.deletion.columns.state')}</TableHead>
              <TableHead>{t('adminOrganizations.deletion.columns.rowsDeleted')}</TableHead>
              <TableHead>{t('adminOrganizations.deletion.columns.error')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {modules.map((module: ReadWorkspaceArchiveModule, index) => (
              // The name is nullable in the schema: the index keeps two rows from sharing a key
              <TableRow key={module.name ?? `module-${index}`}>
                <TableCell>{module.name}</TableCell>
                <TableCell>
                  <Badge variant={MODULE_BADGE[module.status ?? 'pending'] ?? 'secondary'}>
                    {module.step ?? module.status}
                  </Badge>
                </TableCell>
                <TableCell>{module.itemCount ?? '—'}</TableCell>
                <TableCell className="max-w-80 whitespace-normal break-words">
                  {module.errorCode ? `${module.errorCode}${module.errorMessage ? `: ${module.errorMessage}` : ''}` : '—'}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {(process.log ?? []).length > 0 && (
        <div className="flex flex-col gap-1">
          <span className="label">{t('adminOrganizations.deletion.log')}</span>
          <ul className="body text-muted-foreground">
            {(process.log ?? []).map((entry, index) => (
              <li key={`${entry.at}-${index}`}>
                {formatDateTime(intl, entry.at)} · {entry.step} · {entry.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
