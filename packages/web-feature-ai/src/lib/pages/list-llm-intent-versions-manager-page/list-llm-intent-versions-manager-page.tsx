import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useGetLlmConfig, useGetLlmIntentVersions } from '@skeleton/core-api';
import { useTranslation } from '@skeleton/core-translations';
import { Collection } from '@skeleton/web-collection';
import { LayoutContent, LayoutHeader, LayoutTopbar, useBreadcrumb } from '@skeleton/web-layout';
import { SingleFacetFilter } from '../shared';
import { useLlmIntentVersionsListColumns } from './hooks/use-llm-intent-versions-list-columns';

export function LlmIntentVersionsListManagerPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const name = searchParams.get('name') ?? undefined;
  const columns = useLlmIntentVersionsListColumns();
  const { data: config } = useGetLlmConfig();

  const breadcrumbs = useBreadcrumb(
    [
      { label: t('adminLlm.breadcrumb.home'), to: '/' },
      { label: t('adminLlm.breadcrumb.intentVersions'), to: '/llm/intents' },
    ],
    true,
  );

  const intentOptions = useMemo(
    () =>
      (config?.intents ?? [])
        .flatMap((intent) => (intent.name ? [{ value: intent.name, label: intent.name }] : []))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [config?.intents],
  );

  const staticParams = useMemo(() => ({ name }), [name]);

  return (
    <div>
      <header className="sticky top-0 z-30">
        <LayoutTopbar breadcrumbs={breadcrumbs} />
      </header>
      <LayoutContent>
        <LayoutHeader
          pageTitle={name ? t('adminLlm.intentVersions.titleOf', { name }) : t('adminLlm.intentVersions.title')}
          pageDescription={t('adminLlm.intentVersions.description')}
        />
        <div className="flex flex-wrap items-center gap-2">
          <SingleFacetFilter
            title={t('adminLlm.columns.intent')}
            value={name}
            options={intentOptions}
            searchPlaceholder={t('adminLlm.filters.searchIntents')}
            onChange={(next) =>
              setSearchParams(
                (previous) => {
                  const params = new URLSearchParams(previous);
                  if (next) params.set('name', next);
                  else params.delete('name');
                  return params;
                },
                { replace: true },
              )
            }
          />
        </div>
        <Collection
          key={name ?? ''}
          defaultSorting={[{ id: 'createdAt', desc: true }]}
          columns={columns}
          rowHref={(row) => (row.id ? `/llm/intents/${row.id}` : undefined)}
          useQueryFn={useGetLlmIntentVersions}
          staticParams={staticParams}
          queryFields={{
            id: null,
            name: null,
            version: null,
            contentHash: null,
            modality: null,
            structuredOutput: null,
            createdAt: null,
            lastRegisteredAt: null,
          }}
          emptyState={
            <div className="flex flex-col items-center justify-center py-16">
              <p className="title-md text-foreground">{t('adminLlm.intentVersions.empty.title')}</p>
              <p className="body text-muted-foreground">{t('adminLlm.intentVersions.empty.description')}</p>
            </div>
          }
        />
      </LayoutContent>
    </div>
  );
}
