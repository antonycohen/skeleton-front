import { Link } from 'react-router-dom';
import { IconBuilding, IconEye } from '@tabler/icons-react';
import { ReadLlmAgentRun } from '@skeleton/core-api-models';
import { useTranslation } from '@skeleton/core-translations';
import { Button, EntityRef } from '@skeleton/web-components';
import { CollectionColumnHeader, CollectionRowActions, type CollectionColumnDef } from '@skeleton/web-collection';
import { llmAgentRunPath as agentRunPath, LlmAgentRunStatusBadge, useLlmFormat } from '../../shared';

export function useLlmAgentRunsListColumns(): CollectionColumnDef<ReadLlmAgentRun>[] {
  const { t } = useTranslation();
  const { formatDurationMs, formatLlmDate, formatLlmUser } = useLlmFormat();
  return [
    {
      accessorKey: 'startedAt',
      header: ({ column }) => <CollectionColumnHeader column={column} title={t('adminLlm.columns.started')} />,
      cell: ({ row }) => (
        <Button variant="link" className="h-auto justify-start p-0 underline" asChild>
          <Link to={agentRunPath(row.original.id)}>{formatLlmDate(row.original.startedAt) ?? row.original.id}</Link>
        </Button>
      ),
      meta: { className: 'min-w-[170px]' },
    },
    {
      accessorKey: 'agent',
      header: () => <span>{t('adminLlm.columns.agent')}</span>,
      cell: ({ row }) => <span className="font-mono body-sm text-foreground">{row.original.agent ?? '-'}</span>,
      enableSorting: false,
    },
    {
      accessorKey: 'status',
      header: () => <span>{t('adminLlm.columns.status')}</span>,
      cell: ({ row }) => <LlmAgentRunStatusBadge status={row.original.status} />,
      enableSorting: false,
    },
    {
      accessorKey: 'durationMs',
      header: ({ column }) => <CollectionColumnHeader column={column} title={t('adminLlm.columns.duration')} />,
      cell: ({ row }) => <span className="tabular-nums">{formatDurationMs(row.original.durationMs) ?? '-'}</span>,
    },
    {
      id: 'organization',
      header: () => <span>{t('adminLlm.columns.workspace')}</span>,
      cell: ({ row }) => {
        const { organization, organizationId } = row.original;
        if (!organizationId) return <span className="body-sm text-muted-foreground">{t('adminLlm.common.noWorkspace')}</span>;
        return <EntityRef kind="workspace" id={organizationId} name={organization?.name} />;
      },
      enableSorting: false,
    },
    {
      id: 'user',
      header: () => <span>{t('adminLlm.columns.user')}</span>,
      cell: ({ row }) => {
        const { user, userId } = row.original;
        if (!userId) return <span className="text-muted-foreground">-</span>;
        return <EntityRef kind="user" id={userId} name={formatLlmUser(user)} />;
      },
      enableSorting: false,
    },
    {
      accessorKey: 'endedAt',
      header: () => <span>{t('adminLlm.columns.ended')}</span>,
      cell: ({ row }) => <span className="whitespace-nowrap">{formatLlmDate(row.original.endedAt) ?? '-'}</span>,
      enableSorting: false,
    },
    {
      id: 'actions',
      header: () => <div className="text-right">{t('adminLlm.columns.actions')}</div>,
      cell: ({ row }) => {
        const { organizationId } = row.original;
        return (
          <CollectionRowActions
            row={row}
            actions={[
              { label: t('adminLlm.agentRuns.actions.view'), icon: IconEye, linkTo: (run: ReadLlmAgentRun) => agentRunPath(run.id) },
              ...(organizationId
                ? [{ label: t('adminLlm.actions.viewWorkspace'), icon: IconBuilding, linkTo: () => `/workspaces/${organizationId}` }]
                : []),
            ]}
          />
        );
      },
    },
  ];
}
