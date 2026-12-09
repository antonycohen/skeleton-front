import { Link } from 'react-router-dom';
import { IconBuilding, IconEye, IconRepeat } from '@tabler/icons-react';
import { ReadLlmRun } from '@skeleton/core-api-models';
import { useTranslation } from '@skeleton/core-translations';
import { Badge, Button } from '@skeleton/web-components';
import { CollectionColumnHeader, CollectionRowActions, type CollectionColumnDef } from '@skeleton/web-collection';
import { LlmRatingCounts, LlmRunStatusDot, useLlmFormat } from '../../shared';

export function useLlmRunsListColumns(): CollectionColumnDef<ReadLlmRun>[] {
  const { t } = useTranslation();
  const { formatCostUsd, formatLlmDate, formatLlmDateShort, formatLlmUser, formatTokens } = useLlmFormat();
  return [
    {
      accessorKey: 'createdAt',
      header: ({ column }) => <CollectionColumnHeader column={column} title={t('adminLlm.columns.date')} />,
      cell: ({ row }) => {
        const { id, createdAt, status } = row.original;
        return (
          <div className="flex items-center gap-2">
            <LlmRunStatusDot status={status} />
            <Button variant="link" className="h-auto justify-start p-0 underline" asChild>
              <Link to={`/llm/runs/${id}`} title={formatLlmDate(createdAt) ?? undefined}>
                {formatLlmDateShort(createdAt) ?? id}
              </Link>
            </Button>
          </div>
        );
      },
      meta: { className: 'whitespace-nowrap' },
    },
    {
      accessorKey: 'intent',
      header: () => <span>{t('adminLlm.columns.intent')}</span>,
      cell: ({ row }) => {
        const { intent, intentVersion, intentVersionId, attempt } = row.original;
        return (
          <div className="flex items-center gap-2">
            <span className="font-mono body-sm text-foreground">{intent ?? '-'}</span>
            {intentVersion != null && intentVersionId && (
              <Link
                to={`/llm/intents/${encodeURIComponent(intentVersionId)}`}
                className="body-sm text-muted-foreground underline underline-offset-2"
                title={t('adminLlm.runs.columns.versionHint')}
              >
                v{intentVersion}
              </Link>
            )}
            {/* Attempts count from 0: a later one is a fallback after the profiles before it failed. */}
            {attempt != null && attempt > 0 && (
              <Badge variant="warning" className="body-sm-dense">
                {t('adminLlm.runs.columns.fallback', { attempt })}
              </Badge>
            )}
          </div>
        );
      },
      enableSorting: false,
    },
    {
      accessorKey: 'profile',
      header: () => <span>{t('adminLlm.columns.profileModel')}</span>,
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="body text-foreground">{row.original.profile ?? '-'}</span>
          <span className="max-w-56 truncate body-sm text-muted-foreground">{row.original.model ?? ''}</span>
        </div>
      ),
      enableSorting: false,
    },
    {
      id: 'organization',
      header: () => <span>{t('adminLlm.runs.columns.workspaceUser')}</span>,
      cell: ({ row }) => {
        const { organization, organizationId, user, userId } = row.original;
        return (
          <div className="flex flex-col">
            {organizationId ? (
              <Link to={`/workspaces/${organizationId}`} className="body underline underline-offset-2">
                {organization?.name ?? organizationId.slice(0, 8)}
              </Link>
            ) : (
              <span className="body-sm text-muted-foreground">{t('adminLlm.common.noWorkspace')}</span>
            )}
            {userId && (
              <Link to={`/users/${userId}`} className="body-sm text-muted-foreground underline underline-offset-2">
                {formatLlmUser(user) ?? userId.slice(0, 8)}
              </Link>
            )}
          </div>
        );
      },
      enableSorting: false,
    },
    {
      accessorKey: 'costUsd',
      header: ({ column }) => <CollectionColumnHeader column={column} title={t('adminLlm.runs.columns.costTokens')} />,
      cell: ({ row }) => (
        <div className="flex flex-col whitespace-nowrap tabular-nums">
          <span className="body">{formatCostUsd(row.original.costUsd) ?? '-'}</span>
          <span className="body-sm text-muted-foreground" title={t('adminLlm.columns.tokensInOut')}>
            {formatTokens(row.original.inputTokens)} / {formatTokens(row.original.outputTokens)}
          </span>
        </div>
      ),
    },
    {
      id: 'rating',
      header: () => <span>{t('adminLlm.runs.columns.rating')}</span>,
      cell: ({ row }) => <LlmRatingCounts up={row.original.ratingsUp} down={row.original.ratingsDown} />,
      enableSorting: false,
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">{t('adminLlm.columns.actions')}</span>,
      cell: ({ row }) => {
        const { invocationId, organizationId } = row.original;
        return (
          <CollectionRowActions
            row={row}
            actions={[
              { label: t('adminLlm.runs.actions.view'), icon: IconEye, linkTo: (run: ReadLlmRun) => `/llm/runs/${run.id}` },
              ...(invocationId
                ? [
                    {
                      label: t('adminLlm.runs.actions.allAttempts'),
                      icon: IconRepeat,
                      linkTo: () => `/llm/runs?invocation=${invocationId}`,
                    },
                  ]
                : []),
              ...(organizationId
                ? [
                    {
                      label: t('adminLlm.actions.viewWorkspace'),
                      icon: IconBuilding,
                      linkTo: () => `/workspaces/${organizationId}`,
                    },
                  ]
                : []),
            ]}
          />
        );
      },
    },
  ];
}
