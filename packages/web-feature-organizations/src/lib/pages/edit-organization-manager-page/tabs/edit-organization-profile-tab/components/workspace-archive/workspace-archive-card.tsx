import { useEffect, useRef, useState } from 'react';
import { ApiError, useDownloadWorkspaceArchive, useGetWorkspaceArchives, useRequestWorkspaceArchive } from '@skeleton/core-api';
import {
  isWorkspaceArchiveRunning,
  isWorkspaceArchiveStuck,
  ReadWorkspaceArchive,
  workspaceArchiveRunningLimit,
} from '@skeleton/core-api-models';
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Progress,
  Skeleton,
} from '@skeleton/web-components';
import { ArchiveIcon, CalendarClockIcon, DownloadIcon, InfoIcon } from 'lucide-react';
import { toast } from 'sonner';
import { type TFunction, useTranslation } from '@skeleton/core-translations';
import {
  archiveDisplayState,
  archiveErrorText,
  archiveFileName,
  archiveProgress,
  archiveStateLabel,
  archiveStepLabel,
  isTooLateToArchive,
  formatArchiveDate,
  formatArchiveSize,
} from './archive-copy';
import { downloadFile } from './download-file';

const STATE_BADGE = {
  unknown: 'outline',
  running: 'secondary',
  stuck: 'warning',
  ready: 'success',
  failed: 'destructive',
  expired: 'outline',
} as const;

/** The time of an event handler's call (never read during render). */
const clockNow = () => Date.now();

/** The longest delay `setTimeout` holds (2^31 - 1 ms, about 24 days). */
const MAX_TIMER_MS = 2_147_483_647;

/** How many of the latest archives are listed. */
const SHOWN = 5;

/**
 * An archive the request returns that was asked for this long before the click existed already (asked for by
 * someone else since the list was read). Wide enough for the gap between the browser's clock and the server's.
 */
const EXISTED_BEFORE_CLICK_MS = 60_000;


/**
 * The API's error codes for an expired archive and a missing storage (its 503), read from the error body, which the
 * client reads even when a file was expected.
 */
const ARCHIVE_EXPIRED_CODE = 5903;
const ARCHIVE_STORAGE_UNAVAILABLE_CODE = 5904;

/** Why a download failed: from its status, else from its error code. */
const downloadFailure = (failure: ApiError): 'expired' | 'storage' | 'refused' | 'other' => {
  if (failure.httpCode === 410 || failure.errorCode === ARCHIVE_EXPIRED_CODE) {
    return 'expired';
  }
  // Its error code only: a bare 503 (a gateway, a deploy, an overload) is not a missing storage
  if (failure.errorCode === ARCHIVE_STORAGE_UNAVAILABLE_CODE) {
    return 'storage';
  }
  return failure.httpCode === 403 ? 'refused' : 'other';
};

/** What a failed request says: a fixed text per refusal, never the backend's own message. */
const requestFailureText = (t: TFunction, httpCode: number | undefined) => {
  switch (httpCode) {
    case 403:
      return t('adminOrganizations.archive.requestRefused');
    case 409:
      return t('adminOrganizations.archive.alreadyRunning');
    default:
      return t('adminOrganizations.archive.requestFailed');
  }
};

export type WorkspaceArchiveCardProps = {
  className?: string;
  organizationId: string;
  /** `organization.deleteAt`: a pending deletion is said, null otherwise. */
  deleteAt?: string | null;
  /** `organization.status`: a deleted workspace can no longer be archived. */
  status?: string | null;
};

/**
 * The back office's Archive card: staff ask for an archive of the workspace for a customer who
 * asked support, follow it while it is prepared (polled), and download it until it expires. One at a time: the
 * button waits while one is prepared. The API records each staff request and download in the audit trail.
 */
export function WorkspaceArchiveCard({ className, organizationId, deleteAt, status }: WorkspaceArchiveCardProps) {
  const { t, intl } = useTranslation();
  const { data, isPending, isError, error } = useGetWorkspaceArchives(organizationId);
  const all = data?.data ?? [];
  const archives = all.slice(0, SHOWN);
  // Re-rendered when the earliest running archive passes its limit: the poll then returns the same data, and
  // nothing else would turn it from being prepared into stuck
  const [, setClock] = useState(0);
  const earliestLimit = earliestRunningUntil(all);
  useEffect(() => {
    if (earliestLimit === null) {
      return undefined;
    }
    // Capped at the longest delay a timer holds: beyond it, the browser fires at once
    const timer = setTimeout(() => setClock(Date.now()), Math.min(MAX_TIMER_MS, Math.max(0, earliestLimit - Date.now()) + 1));
    return () => clearTimeout(timer);
  }, [earliestLimit]);
  // From the whole list, as the polling: an archive running beyond the rows shown still holds the button
  const running = all.some((archive) => isWorkspaceArchiveRunning(archive));
  // Set by the API's error code 5904 only (a request or a download refused for a missing storage), cleared by a
  // later successful request or download, never by a refetch of the list (which the refusal itself triggers). It
  // never locks the request: a new request is how a storage that came back is found.
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  // Deleted, or its date passed (the hourly task marks it deleted): no archive can be produced any more
  const tooLate = isTooLateToArchive(status, deleteAt);
  // What was true when the request was made: the answer is the archive being prepared, if there was one
  const atClick = useRef<{ at: number; running: Set<string>; stuck: Set<string> }>({
    at: 0,
    running: new Set(),
    stuck: new Set(),
  });

  const requestArchive = useRequestWorkspaceArchive({
    onSuccess: (archive) => {
      setStorageUnavailable(false);
      const id = archive.id ?? '';
      const askedBefore =
        !!archive.requestedAt && new Date(archive.requestedAt).getTime() < atClick.current.at - EXISTED_BEFORE_CLICK_MS;
      if (atClick.current.stuck.has(id)) {
        toast.success(t('adminOrganizations.archive.restarted'));
      } else if (atClick.current.running.has(id) || askedBefore) {
        toast.info(t('adminOrganizations.archive.alreadyRunning'));
      } else {
        toast.success(t('adminOrganizations.archive.requested'));
      }
    },
    onError: (failure) => {
      if (failure.errorCode === ARCHIVE_STORAGE_UNAVAILABLE_CODE) {
        setStorageUnavailable(true);
        return;
      }
      toast.error(requestFailureText(t, failure.httpCode));
    },
  });
  const downloadArchive = useDownloadWorkspaceArchive();

  const download = async (archive: ReadWorkspaceArchive) => {
    if (!archive.id) {
      return;
    }
    let blob: Blob;
    try {
      blob = await downloadArchive.mutateAsync({ organizationId, archiveId: archive.id });
    } catch (failure) {
      switch (downloadFailure(failure as ApiError)) {
        case 'storage':
          setStorageUnavailable(true);
          return;
        case 'expired':
          toast.error(t('adminOrganizations.archive.expiredOnDownload'));
          return;
        case 'refused':
          toast.error(t('adminOrganizations.archive.downloadRefused'));
          return;
        default:
          toast.error(t('adminOrganizations.archive.downloadFailed'));
          return;
      }
    }
    // Saved here, not from a per-call callback, which is not run once the card has unmounted: the download is
    // counted, so the file must be saved
    downloadFile(blob, archiveFileName(archive, organizationId));
    setStorageUnavailable(false);
  };

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{t('adminOrganizations.archive.title')}</CardTitle>
        <CardDescription>{t('adminOrganizations.archive.description')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {deleteAt && !tooLate && (
          <Alert variant="warning">
            <CalendarClockIcon />
            <AlertDescription>
              {t('adminOrganizations.archive.pendingDeletion', { date: formatArchiveDate(intl, deleteAt) })}
            </AlertDescription>
          </Alert>
        )}
        {tooLate && (
          <Alert variant="destructive">
            <InfoIcon />
            <AlertDescription>{t('adminOrganizations.archive.tooLate')}</AlertDescription>
          </Alert>
        )}
        {storageUnavailable && (
          <Alert variant="destructive">
            <InfoIcon />
            <AlertDescription>{t('adminOrganizations.archive.unavailable')}</AlertDescription>
          </Alert>
        )}
        <div>
          <Button
            onClick={() => {
              atClick.current = {
                at: clockNow(),
                running: new Set(all.filter((listed) => isWorkspaceArchiveRunning(listed)).flatMap((l) => (l.id ? [l.id] : []))),
                stuck: new Set(all.filter((listed) => isWorkspaceArchiveStuck(listed)).flatMap((l) => (l.id ? [l.id] : []))),
              };
              requestArchive.mutate({ organizationId });
            }}
            isLoading={requestArchive.isPending}
            disabled={running || tooLate || isPending || isError || requestArchive.isPending}
          >
            <ArchiveIcon className="mr-2 size-4" />
            {archives.length ? t('adminOrganizations.archive.requestAgain') : t('adminOrganizations.archive.request')}
          </Button>
        </div>

        {isPending ? (
          <div className="flex flex-col gap-3" aria-busy="true" aria-label={t('adminOrganizations.archive.loading')}>
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-5 w-2/3" />
          </div>
        ) : isError ? (
          <Alert variant="destructive">
            <InfoIcon />
            <AlertDescription>
              {error?.httpCode === 403 ? t('adminOrganizations.archive.forbidden') : t('adminOrganizations.archive.loadError')}
            </AlertDescription>
          </Alert>
        ) : archives.length === 0 ? (
          <p className="body text-muted-foreground">{t('adminOrganizations.archive.empty')}</p>
        ) : (
          <ul className="flex flex-col divide-y rounded-lg border" aria-label={t('adminOrganizations.archive.list')}>
            {archives.map((archive, index) => (
              <ArchiveRow
                // The id is nullable in the schema: the index keeps two rows from sharing a key
                key={archive.id ?? `archive-${index}`}
                archive={archive}
                onDownload={() => void download(archive)}
                isDownloading={downloadArchive.isPending && downloadArchive.variables?.archiveId === archive.id}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

/** The earliest `runningUntil` still ahead among the archives being prepared, in ms; null when none. */
const earliestRunningUntil = (archives: ReadWorkspaceArchive[]): number | null => {
  // The API's runningUntil, or the fallback age for an archive without one: the same limit as the stuck state's
  const limits = archives
    .filter((archive) => isWorkspaceArchiveRunning(archive))
    .map((archive) => workspaceArchiveRunningLimit(archive))
    .filter((limit): limit is number => limit !== null);
  return limits.length ? Math.min(...limits) : null;
};

function ArchiveRow({
  archive,
  onDownload,
  isDownloading,
}: {
  archive: ReadWorkspaceArchive;
  onDownload: () => void;
  isDownloading: boolean;
}) {
  const { t, intl } = useTranslation();
  const state = archiveDisplayState(archive);
  const progress = archiveProgress(archive.steps);
  return (
    <li className="flex flex-col gap-2 px-4 py-3" data-state={state}>
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <Badge variant={STATE_BADGE[state]}>
              {state === 'unknown' ? (archive.status ?? archiveStateLabel(t, state)) : archiveStateLabel(t, state)}
            </Badge>
            <span className="body text-muted-foreground">
              {t('adminOrganizations.archive.requestedAt', { date: formatArchiveDate(intl, archive.requestedAt) })}
            </span>
          </div>
          {state === 'ready' && (
            <span className="body text-muted-foreground">
              {t('adminOrganizations.archive.availableUntil', {
                size: formatArchiveSize(intl, archive.fileSize),
                date: formatArchiveDate(intl, archive.expiresAt),
              })}
            </span>
          )}
          {state === 'expired' && (
            <span className="body text-muted-foreground">
              {t('adminOrganizations.archive.expiredAt', {
                date: formatArchiveDate(intl, archive.fileDeletedAt ?? archive.expiresAt),
              })}
            </span>
          )}
          {state === 'failed' && <span className="body text-destructive">{archiveErrorText(t, archive.errorCode)}</span>}
          {state === 'stuck' && <span className="body text-destructive">{t('adminOrganizations.archive.stuck')}</span>}
        </div>
        {state === 'ready' && (
          <Button variant="outline" size="sm" onClick={onDownload} isLoading={isDownloading}>
            <DownloadIcon className="mr-2 size-4" />
            {t('adminOrganizations.archive.download')}
          </Button>
        )}
      </div>
      {state === 'running' && (
        <div className="flex flex-col gap-1">
          <span className="body text-muted-foreground">
            {archiveStepLabel(t, archive.step)}
            {progress.total > 0 &&
              ` · ${t('adminOrganizations.archive.progress', { done: progress.done, total: progress.total })}`}
          </span>
          <Progress value={progress.total ? progress.percent : null} aria-label={t('adminOrganizations.archive.progressLabel')} />
        </div>
      )}
    </li>
  );
}
