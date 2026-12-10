import { useGetLlmAgentRuns } from '@skeleton/core-api';
import { useTranslation } from '@skeleton/core-translations';
import { Collection } from '@skeleton/web-collection';
import { LayoutContent, LayoutHeader, LayoutTopbar, useBreadcrumb } from '@skeleton/web-layout';
import { useLlmAgentRunsListColumns } from './hooks/use-llm-agent-runs-list-columns';
import { useLlmAgentRunsFilters } from './hooks/use-llm-agent-runs-filters';
import { LlmAgentRunsFiltersBar } from './components/llm-agent-runs-filters-bar';
import { llmAgentRunPath } from '../shared';

export function LlmAgentRunsListManagerPage() {
  const { t } = useTranslation();
  const { state, apiFilter, update, clear, isFiltered } = useLlmAgentRunsFilters();
  const columns = useLlmAgentRunsListColumns();

  const breadcrumbs = useBreadcrumb(
    [
      { label: t('adminLlm.breadcrumb.home'), to: '/' },
      { label: t('adminLlm.breadcrumb.agentRuns'), to: '/llm/agent-runs' },
    ],
    true,
  );

  return (
    <div>
      <header className="sticky top-0 z-30">
        <LayoutTopbar breadcrumbs={breadcrumbs} />
      </header>
      <LayoutContent>
        <LayoutHeader
          pageTitle={t('adminLlm.agentRuns.title')}
          pageDescription={t('adminLlm.agentRuns.description')}
        />
        <LlmAgentRunsFiltersBar state={state} onChange={update} onClear={clear} isFiltered={isFiltered} />
        {/* Keyed by the filters: a new set starts at the first page. */}
        <Collection
          key={JSON.stringify(apiFilter)}
          defaultSorting={[{ id: 'startedAt', desc: true }]}
          columns={columns}
          rowHref={(row) => (row.id ? llmAgentRunPath(row.id) : undefined)}
          useQueryFn={useGetLlmAgentRuns}
          staticParams={apiFilter}
          queryFields={{
            id: null,
            agent: null,
            status: null,
            startedAt: null,
            endedAt: null,
            durationMs: null,
            organizationId: null,
            organization: { fields: { id: null, name: null } },
            userId: null,
            user: { fields: { id: null, email: null, firstName: null, lastName: null } },
            jobId: null,
          }}
          emptyState={
            <div className="flex flex-col items-center justify-center py-16">
              <p className="title-md text-foreground">{t('adminLlm.agentRuns.empty.title')}</p>
              <p className="body text-muted-foreground">
                {isFiltered ? t('adminLlm.agentRuns.empty.filtered') : t('adminLlm.agentRuns.empty.none')}
              </p>
            </div>
          }
        />
      </LayoutContent>
    </div>
  );
}
