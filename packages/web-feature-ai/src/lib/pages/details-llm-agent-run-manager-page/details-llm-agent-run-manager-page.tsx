import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ListIcon } from 'lucide-react';
import { useGetLlmAgentRunById } from '@skeleton/core-api';
import { useTranslation } from '@skeleton/core-translations';
import { Button, Card, CardDescription, CardTitle, EntityRef, Skeleton } from '@skeleton/web-components';
import { shortId } from '@skeleton/core-utils';
import { LayoutContent, LayoutHeader, LayoutTopbar, useBreadcrumb } from '@skeleton/web-layout';
import {
  DetailList,
  DetailRow,
  JsonBlock,
  llmAgentRunPath as agentRunPath,
  LlmAgentRunStatusBadge,
  useLlmFormat,
} from '../shared';
import { LlmAgentRunStepsCard } from './components/llm-agent-run-steps-card';
import { LlmAgentRunLlmRunsCard } from './components/llm-agent-run-llm-runs-card';
import { LlmAgentRunTimelineCard } from './components/llm-agent-run-timeline-card';
import { LlmAgentRunSelectionPanel } from './components/llm-agent-run-selection-panel';
import { buildAgentRunTimeline, TimelineSelection } from './agent-run-timeline';

export function LlmAgentRunDetailsManagerPage() {
  const { agentRunId = '' } = useParams<{ agentRunId: string }>();
  // One mount per run: following a parent-run link starts the timeline's selection over.
  return <LlmAgentRunDetails key={agentRunId} agentRunId={agentRunId} />;
}

function LlmAgentRunDetails({ agentRunId }: { agentRunId: string }) {
  const { t } = useTranslation();
  const { decimal, formatDurationMs, formatLlmDate, formatLlmUser } = useLlmFormat();
  const [selection, setSelection] = useState<TimelineSelection | null>(null);
  // No `fields`: the API answers everything, steps and LLM runs included.
  const { data: run, isLoading, error } = useGetLlmAgentRunById({ id: agentRunId }, { enabled: !!agentRunId });

  const title = run?.agent ?? t('adminLlm.agentRun.fallbackTitle', { id: shortId(agentRunId) });
  const breadcrumbs = useBreadcrumb(
    [
      { label: t('adminLlm.breadcrumb.home'), to: '/' },
      { label: t('adminLlm.breadcrumb.agentRuns'), to: '/llm/agent-runs' },
      { label: title, to: agentRunPath(agentRunId) },
    ],
    true,
  );

  const steps = useMemo(() => run?.steps ?? [], [run?.steps]);
  const llmRuns = useMemo(() => run?.llmRuns ?? [], [run?.llmRuns]);
  const timeline = useMemo(
    // `now` left to its default: the end of the axis of a run still running, taken when the run loads.
    () => (run ? buildAgentRunTimeline(run, steps, llmRuns, undefined, decimal) : null),
    [run, steps, llmRuns, decimal],
  );
  const selectedKey = selection?.kind === 'step' ? selection.key : null;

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
              run
                ? t('adminLlm.agentRun.descriptionOf', { date: formatLlmDate(run.startedAt) ?? '' })
                : t('adminLlm.agentRun.title')
            }
            actions={
              run && (
                <Button variant="outline" asChild>
                  <Link to={`/llm/runs?agentRun=${encodeURIComponent(agentRunId)}`}>
                    <ListIcon className="size-4" />
                    {t('adminLlm.agentRun.itsLlmRuns')}
                  </Link>
                </Button>
              )
            }
          />
          {run?.status && (
            <div className="flex items-center gap-2">
              <LlmAgentRunStatusBadge status={run.status} />
            </div>
          )}
        </div>

        {isLoading && !run ? (
          <div className="flex flex-col gap-6">
            <Skeleton className="h-48 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : error && !run ? (
          <Card className="gap-2 border-rose-200 px-6">
            <CardTitle className="text-rose-700">
              {error.httpCode === 404 ? t('adminLlm.agentRun.notFound') : t('adminLlm.agentRun.loadError')}
            </CardTitle>
            <CardDescription>{error.error}</CardDescription>
          </Card>
        ) : (
          run && (
            <div className="flex flex-col gap-6">
              {run.error && (
                <Card className="gap-3 border-rose-200 px-6">
                  <CardTitle className="text-rose-700">{t('adminLlm.common.error')}</CardTitle>
                  <p className="whitespace-pre-wrap break-words rounded-md bg-rose-50 px-3 py-2 font-mono body-sm text-rose-700">
                    {run.error}
                  </p>
                </Card>
              )}

              <Card className="gap-4 px-6">
                <CardTitle>{t('adminLlm.agentRun.title')}</CardTitle>
                <DetailList>
                  <DetailRow label={t('adminLlm.agentRun.runId')} mono>
                    {run.id}
                  </DetailRow>
                  <DetailRow label={t('adminLlm.columns.status')}>
                    <LlmAgentRunStatusBadge status={run.status} />
                  </DetailRow>
                  <DetailRow label={t('adminLlm.columns.started')}>{formatLlmDate(run.startedAt)}</DetailRow>
                  <DetailRow label={t('adminLlm.columns.ended')}>{formatLlmDate(run.endedAt)}</DetailRow>
                  <DetailRow label={t('adminLlm.columns.duration')}>{formatDurationMs(run.durationMs)}</DetailRow>
                  <DetailRow label={t('adminLlm.agentRun.parentRun')}>
                    {run.parentRunId ? <EntityRef kind="agentRun" id={run.parentRunId} /> : null}
                  </DetailRow>
                  <DetailRow label={t('adminLlm.agentRun.replayedStep')} mono>
                    {run.replayedStep}
                  </DetailRow>
                  <DetailRow label={t('adminLlm.columns.workspace')}>
                    {run.organizationId ? (
                      <EntityRef kind="workspace" id={run.organizationId} name={run.organization?.name} />
                    ) : (
                      t('adminLlm.common.noWorkspace')
                    )}
                  </DetailRow>
                  <DetailRow label={t('adminLlm.columns.user')}>
                    {run.userId ? <EntityRef kind="user" id={run.userId} name={formatLlmUser(run.user)} /> : null}
                  </DetailRow>
                  <DetailRow label={t('adminLlm.columns.job')}>
                    {run.jobId ? <EntityRef kind="job" id={run.jobId} /> : null}
                  </DetailRow>
                  <DetailRow label={t('adminLlm.agentRun.conversation')} mono>
                    {run.conversationId}
                  </DetailRow>
                  <DetailRow label={t('adminLlm.agentRun.contextSource')}>{run.contextSource}</DetailRow>
                </DetailList>
              </Card>

              {timeline && (
                <>
                  <LlmAgentRunTimelineCard run={run} timeline={timeline} selection={selection} onSelect={setSelection} />
                  <LlmAgentRunSelectionPanel run={run} selection={selection} rows={timeline.rows} />
                </>
              )}

              <Card className="gap-4 px-6">
                <CardTitle>{t('adminLlm.agentRun.state')}</CardTitle>
                <div className="flex flex-col gap-2">
                  <JsonBlock title={t('adminLlm.agentRun.inputs')} value={run.inputs} />
                  <JsonBlock title={t('adminLlm.timeline.finalState')} value={run.finalState} />
                </div>
              </Card>

              <LlmAgentRunStepsCard runId={agentRunId} steps={steps} llmRuns={llmRuns} selectedKey={selectedKey} />

              <LlmAgentRunLlmRunsCard steps={steps} llmRuns={llmRuns} selectedKey={selectedKey} />
            </div>
          )
        )}
      </LayoutContent>
    </div>
  );
}
