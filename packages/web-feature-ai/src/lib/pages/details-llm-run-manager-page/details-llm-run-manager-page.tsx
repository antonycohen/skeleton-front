import { Link, useParams } from 'react-router-dom';
import { CloudDownload, ListIcon, WorkflowIcon } from 'lucide-react';
import { toast } from 'sonner';
import { useDownloadLlmRunPayload, useGetLlmRunById } from '@skeleton/core-api';
import { parseLlmRunPayload } from '@skeleton/core-api-models';
import { useConnectedUser } from '@skeleton/core-store-session';
import { useTranslation } from '@skeleton/core-translations';
import { Button, Card, CardDescription, CardTitle, Skeleton } from '@skeleton/web-components';
import { LayoutContent, LayoutHeader, LayoutTopbar, useBreadcrumb } from '@skeleton/web-layout';
import { downloadBlob, JsonBlock, llmAgentRunPath, LlmRunStatusBadge, useLlmFormat } from '../shared';
import { LlmRunSummaryCard } from './components/llm-run-summary-card';
import { LlmRunAttemptsCard } from './components/llm-run-attempts-card';
import { LlmRunPayloadCards } from './components/llm-run-payload-cards';
import { LlmRunRatingCard } from './components/llm-run-rating-card';
import { shortId } from '@skeleton/core-utils';

export function LlmRunDetailsManagerPage() {
  const { runId = '' } = useParams<{ runId: string }>();
  const connectedUser = useConnectedUser();
  const { t, tNode } = useTranslation();
  const { formatLlmDate } = useLlmFormat();

  // No `fields`: the API answers its detail set (payload, attempts, ratings, workspace and user).
  const { data: run, isLoading, error } = useGetLlmRunById({ id: runId }, { enabled: !!runId });
  const { mutateAsync: downloadPayload, isPending: isDownloading } = useDownloadLlmRunPayload();

  // The whole payload as recorded, wherever it is kept (the row, or the storage when it was too big).
  const handleDownloadPayload = () => {
    toast.promise(
      downloadPayload(runId).then((blob) => downloadBlob(blob, `llm-run-${runId}.json`)),
      {
        loading: t('adminLlm.run.download.loading'),
        success: t('adminLlm.run.download.success'),
        error: (failure) =>
          t('adminLlm.run.download.error', {
            message: failure?.error ?? failure?.message ?? t('adminLlm.common.unknownError'),
          }),
      },
    );
  };

  const title = run?.intent ?? t('adminLlm.run.fallbackTitle', { id: shortId(runId) });
  const breadcrumbs = useBreadcrumb(
    [
      { label: t('adminLlm.breadcrumb.home'), to: '/' },
      { label: t('adminLlm.breadcrumb.llmRuns'), to: '/llm/runs' },
      { label: title, to: `/llm/runs/${runId}` },
    ],
    true,
  );

  const payload = parseLlmRunPayload(run?.payload);
  const attempts = run?.attempts ?? [];
  const ratings = run?.ratings ?? [];

  return (
    <div>
      <header className="sticky top-0 z-30">
        <LayoutTopbar breadcrumbs={breadcrumbs} />
      </header>
      <LayoutContent>
        <div className="flex w-full flex-col gap-2">
          <LayoutHeader
            pageTitle={title}
            pageDescription={
              run ? t('adminLlm.run.descriptionOf', { date: formatLlmDate(run.createdAt) ?? '' }) : t('adminLlm.run.title')
            }
            actions={
              run && (
                <>
                  {run.intent && (
                    <Button variant="outline" asChild>
                      <Link to={`/llm/runs?intent=${encodeURIComponent(run.intent)}`}>
                        <ListIcon className="size-4" />
                        {t('adminLlm.actions.runsOfIntent')}
                      </Link>
                    </Button>
                  )}
                  {run.agentRunId && (
                    <Button variant="outline" asChild>
                      <Link to={llmAgentRunPath(run.agentRunId)}>
                        <WorkflowIcon className="size-4" />
                        {t('adminLlm.runs.filters.agentRun')}
                      </Link>
                    </Button>
                  )}
                  {(run.payloadBytes ?? 0) > 0 && (
                    <Button variant="outline" onClick={handleDownloadPayload} isLoading={isDownloading}>
                      {!isDownloading && <CloudDownload className="size-4" />}
                      {t('adminLlm.run.downloadPayload')}
                    </Button>
                  )}
                </>
              )
            }
          />
          {run?.status && (
            <div className="flex items-center gap-2">
              <LlmRunStatusBadge status={run.status} />
            </div>
          )}
        </div>

        {isLoading && !run ? (
          <div className="flex max-w-5xl flex-col gap-6">
            <Skeleton className="h-64 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
        ) : error && !run ? (
          <Card className="max-w-5xl gap-2 border-rose-200 px-6">
            <CardTitle className="text-rose-700">
              {error.httpCode === 404 ? t('adminLlm.run.notFound') : t('adminLlm.run.loadError')}
            </CardTitle>
            <CardDescription>{error.error}</CardDescription>
          </Card>
        ) : (
          run && (
            <div className="flex max-w-5xl flex-col gap-6">
              {run.error && (
                <Card className="gap-3 border-rose-200 px-6">
                  <CardTitle className="text-rose-700">{t('adminLlm.common.error')}</CardTitle>
                  <p className="whitespace-pre-wrap break-words rounded-md bg-rose-50 px-3 py-2 font-mono body-sm text-rose-700">
                    {run.error}
                  </p>
                </Card>
              )}

              <LlmRunSummaryCard run={run} />

              {run.agentRunId && (
                <Card className="gap-2 px-6">
                  <CardTitle>{t('adminLlm.columns.agent')}</CardTitle>
                  <p className="body text-muted-foreground">
                    {tNode('adminLlm.run.madeBy', {
                      execution: run.agentStepExecution ?? 'none',
                      step: <span className="font-mono text-foreground">{run.agentStep ?? '-'}</span>,
                      run: (
                        <Link
                          to={llmAgentRunPath(run.agentRunId)}
                          className="font-mono text-foreground underline underline-offset-2"
                        >
                          {run.agentRunId}
                        </Link>
                      ),
                    })}
                  </p>
                </Card>
              )}

              {attempts.length > 1 && <LlmRunAttemptsCard runId={runId} attempts={attempts} />}

              <LlmRunRatingCard
                // Reset on another run, or when the operator's own rating changes: another rating or a
                // refetch keeps their draft.
                key={(() => {
                  const own = ratings.find((rating) => rating.raterType === 'operator' && rating.raterId === connectedUser?.id);
                  return `${runId}:${own ? `${own.id}:${own.updatedAt}` : 'none'}`;
                })()}
                runId={runId}
                ratings={ratings}
                operatorId={connectedUser?.id}
              />

              {payload ? (
                <LlmRunPayloadCards runId={runId} payload={payload} />
              ) : (
                <Card className="gap-2 px-6">
                  <CardTitle>{t('adminLlm.run.payload')}</CardTitle>
                  <CardDescription>{t('adminLlm.run.noPayload')}</CardDescription>
                </Card>
              )}

              {run.payload && (
                <Card className="gap-4 px-6">
                  <CardTitle>{t('adminLlm.run.rawPayload')}</CardTitle>
                  <JsonBlock title="payload" value={run.payload} />
                </Card>
              )}
            </div>
          )
        )}
      </LayoutContent>
    </div>
  );
}
