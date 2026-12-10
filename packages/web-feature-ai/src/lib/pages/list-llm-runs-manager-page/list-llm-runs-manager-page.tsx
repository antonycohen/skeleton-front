import { useState } from 'react';
import { LlmRunsSummaryLine } from './components/llm-runs-summary-line';
import { CloudDownload } from 'lucide-react';
import { useGetLlmRuns } from '@skeleton/core-api';
import { useTranslation } from '@skeleton/core-translations';
import { Button } from '@skeleton/web-components';
import { Collection } from '@skeleton/web-collection';
import { LayoutContent, LayoutHeader, LayoutTopbar, useBreadcrumb } from '@skeleton/web-layout';
import { useLlmRunsListColumns } from './hooks/use-llm-runs-list-columns';
import { useLlmRunsFilters } from './hooks/use-llm-runs-filters';
import { LlmRunsFiltersBar } from './components/llm-runs-filters-bar';
import { ExportLlmRunsModal } from './components/export-llm-runs-modal';

export function LlmRunsListManagerPage() {
  const { t } = useTranslation();
  const [isExportOpen, setIsExportOpen] = useState(false);
  // Kept here: the collection remounts on every filter change and would fall back to its default.
  const [pageSize, setPageSize] = useState(50);
  const { state, apiFilter, update, clear, isFiltered } = useLlmRunsFilters();
  const columns = useLlmRunsListColumns();

  const breadcrumbs = useBreadcrumb(
    [
      { label: t('adminLlm.breadcrumb.home'), to: '/' },
      { label: t('adminLlm.breadcrumb.llmRuns'), to: '/llm/runs' },
    ],
    true,
  );

  return (
    <div>
      <header className="sticky top-0 z-30">
        <LayoutTopbar breadcrumbs={breadcrumbs} />
      </header>
      {/* A wide data table: the whole width a laptop gives (all its columns fit at 1600 px), but no more
          than 80% of a large screen, where full width would spread it too thin. */}
      <LayoutContent className="max-w-none min-[1920px]:max-w-[80%]">
        <LayoutHeader
          pageTitle={t('adminLlm.runs.title')}
          pageDescription={t('adminLlm.runs.description')}
          actions={
            <Button variant="outline" onClick={() => setIsExportOpen(true)}>
              <CloudDownload className="size-4" />
              {t('adminLlm.runs.export.action')}
            </Button>
          }
        />
        <LlmRunsFiltersBar state={state} onChange={update} onClear={clear} isFiltered={isFiltered} />
        <LlmRunsSummaryLine filters={apiFilter} />
        {/* Keyed by the filters: a new set starts at the first page, never at an offset past its end. */}
        <Collection
          key={JSON.stringify(apiFilter)}
          pageSizeOptions={[10, 20, 50, 100]}
          defaultPageSize={pageSize}
          onPageSizeChange={setPageSize}
          defaultSorting={[{ id: 'createdAt', desc: true }]}
          columns={columns}
          rowHref={(row) => (row.id ? `/llm/runs/${row.id}` : undefined)}
          useQueryFn={useGetLlmRuns}
          staticParams={apiFilter}
          queryFields={{
            id: null,
            invocationId: null,
            attempt: null,
            createdAt: null,
            status: null,
            intent: null,
            intentVersion: null,
            intentVersionId: null,
            profile: null,
            model: null,
            organizationId: null,
            organization: { fields: { id: null, name: null } },
            userId: null,
            user: { fields: { id: null, email: null, firstName: null, lastName: null } },
            inputTokens: null,
            outputTokens: null,
            costUsd: null,
            ratingsUp: null,
            ratingsDown: null,
          }}
          emptyState={
            <div className="flex flex-col items-center justify-center py-16">
              <p className="title-md text-foreground">{t('adminLlm.runs.empty.title')}</p>
              <p className="body text-muted-foreground">
                {isFiltered ? t('adminLlm.runs.empty.filtered') : t('adminLlm.runs.empty.none')}
              </p>
            </div>
          }
        />
      </LayoutContent>

      <ExportLlmRunsModal open={isExportOpen} onOpenChange={setIsExportOpen} filters={apiFilter} />
    </div>
  );
}
