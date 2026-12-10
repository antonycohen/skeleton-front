import { Link } from 'react-router-dom';
import { IconEye, IconList } from '@tabler/icons-react';
import { ReadLlmIntentVersion } from '@skeleton/core-api-models';
import { useTranslation } from '@skeleton/core-translations';
import { Badge, Button } from '@skeleton/web-components';
import { CollectionColumnHeader, CollectionRowActions, type CollectionColumnDef } from '@skeleton/web-collection';
import { useLlmFormat } from '../../shared';

export function useLlmIntentVersionsListColumns(): CollectionColumnDef<ReadLlmIntentVersion>[] {
  const { t } = useTranslation();
  const { formatLlmDate, modalityLabel } = useLlmFormat();
  return [
    {
      accessorKey: 'name',
      header: () => <span>{t('adminLlm.columns.intent')}</span>,
      cell: ({ row }) => <span className="font-mono body-sm text-foreground">{row.original.name ?? '-'}</span>,
      enableSorting: false,
    },
    {
      accessorKey: 'version',
      header: ({ column }) => <CollectionColumnHeader column={column} title={t('adminLlm.columns.version')} />,
      cell: ({ row }) => (
        <Button variant="link" className="h-auto justify-start p-0 underline" asChild>
          <Link to={`/llm/intents/${row.original.id}`}>v{row.original.version ?? '?'}</Link>
        </Button>
      ),
    },
    {
      accessorKey: 'modality',
      header: () => <span>{t('adminLlm.columns.modality')}</span>,
      cell: ({ row }) => <span>{modalityLabel(row.original.modality) ?? '-'}</span>,
      enableSorting: false,
    },
    {
      accessorKey: 'structuredOutput',
      header: () => <span>{t('adminLlm.columns.output')}</span>,
      cell: ({ row }) =>
        row.original.structuredOutput ? (
          <Badge variant="secondary">{t('adminLlm.common.structured')}</Badge>
        ) : (
          <Badge variant="outline">{t('adminLlm.common.rawText')}</Badge>
        ),
      enableSorting: false,
    },
    {
      accessorKey: 'contentHash',
      header: () => <span>{t('adminLlm.columns.contentHash')}</span>,
      cell: ({ row }) => (
        <span className="font-mono body-sm text-muted-foreground">{row.original.contentHash?.slice(0, 12) ?? '-'}</span>
      ),
      enableSorting: false,
    },
    {
      accessorKey: 'createdAt',
      header: ({ column }) => <CollectionColumnHeader column={column} title={t('adminLlm.columns.created')} />,
      cell: ({ row }) => <span className="whitespace-nowrap">{formatLlmDate(row.original.createdAt) ?? '-'}</span>,
    },
    {
      accessorKey: 'lastRegisteredAt',
      header: () => <span>{t('adminLlm.columns.lastRegistered')}</span>,
      cell: ({ row }) => (
        <span className="whitespace-nowrap">{formatLlmDate(row.original.lastRegisteredAt) ?? '-'}</span>
      ),
      enableSorting: false,
    },
    {
      id: 'actions',
      header: () => <div className="text-right">{t('adminLlm.columns.actions')}</div>,
      cell: ({ row }) => (
        <CollectionRowActions
          row={row}
          actions={[
            {
              label: t('adminLlm.intentVersions.actions.view'),
              icon: IconEye,
              linkTo: (version: ReadLlmIntentVersion) => `/llm/intents/${version.id}`,
            },
            {
              label: t('adminLlm.actions.runsOfIntent'),
              icon: IconList,
              linkTo: (version: ReadLlmIntentVersion) =>
                `/llm/runs?intent=${encodeURIComponent(version.name ?? '')}`,
            },
          ]}
        />
      ),
    },
  ];
}
