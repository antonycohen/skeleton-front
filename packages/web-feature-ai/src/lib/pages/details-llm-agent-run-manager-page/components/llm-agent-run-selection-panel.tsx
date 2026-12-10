import { Link } from 'react-router-dom';
import { ArrowDownIcon } from 'lucide-react';
import { ReadLlmAgentRun, ReadLlmAgentRunStep } from '@skeleton/core-api-models';
import { useTranslation } from '@skeleton/core-translations';
import { Button, Card, CardTitle } from '@skeleton/web-components';
import { JsonBlock, LlmRunStatusDot, LlmStepStatusBadge, useLlmFormat } from '../../shared';
import { formatTimelineDuration, TimelineSelection, TimelineStepRow } from '../agent-run-timeline';
import { stepKey } from '../agent-run-steps';

/** Where the steps card and the LLM runs card show a step execution: the panel jumps there. */
export const stepAnchorId = (key: string) => `agent-step-${key.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
export const stepLlmRunsAnchorId = (key: string) => `agent-step-llm-runs-${key.replace(/[^a-zA-Z0-9_-]/g, '_')}`;

const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'center' });

type SelectionPanelProps = {
  run: ReadLlmAgentRun;
  selection: TimelineSelection | null;
  rows: TimelineStepRow[];
};

/** What the timeline's selected row is: the run's input, a step execution with its calls, the final state. */
export function LlmAgentRunSelectionPanel({ run, selection, rows }: SelectionPanelProps) {
  const { t } = useTranslation();
  const { decimal, formatDurationMs, formatLlmDate } = useLlmFormat();
  if (!selection) {
    return (
      <p className="rounded-lg border border-dashed border-border-subtle px-4 py-3 body text-muted-foreground">
        {t('adminLlm.selection.empty')}
      </p>
    );
  }

  if (selection.kind !== 'step') {
    const isInput = selection.kind === 'inputs';
    return (
      <Card className="gap-3 px-6" aria-live="polite">
        <CardTitle>
          {isInput
            ? run.parentRunId
              ? t('adminLlm.timeline.replayedInput')
              : t('adminLlm.timeline.runInput')
            : t('adminLlm.timeline.finalState')}
        </CardTitle>
        <JsonBlock
          title={isInput ? t('adminLlm.agentRun.inputs') : t('adminLlm.timeline.finalState')}
          value={isInput ? run.inputs : run.finalState}
          defaultOpen
          emptyLabel={t('adminLlm.selection.notRecorded')}
        />
      </Card>
    );
  }

  const row = rows.find((candidate) => candidate.key === selection.key);
  const step: ReadLlmAgentRunStep | undefined = (run.steps ?? []).find(
    (candidate) => stepKey(candidate.step, candidate.execution) === selection.key,
  );
  if (!row || !step) return null;

  return (
    <Card className="gap-3 px-6" aria-live="polite">
      <div className="flex flex-wrap items-center gap-3">
        <CardTitle className="font-mono">
          {row.step}
          {row.executionLabel && <span className="font-normal text-muted-foreground"> {row.executionLabel}</span>}
        </CardTitle>
        <LlmStepStatusBadge status={step.status} />
        <span className="body-sm tabular-nums text-muted-foreground">
          {row.running ? t('adminLlm.timeline.running') : formatTimelineDuration(row.durationMs, decimal)}
          {step.endedAt && ` · ${t('adminLlm.selection.ended', { date: formatLlmDate(step.endedAt) })}`}
        </span>
        <span className="ml-auto flex gap-2">
          <Button variant="outline" size="sm" onClick={() => scrollTo(stepAnchorId(row.key))}>
            <ArrowDownIcon className="size-4" />
            {t('adminLlm.selection.inSteps')}
          </Button>
          {row.calls.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => scrollTo(stepLlmRunsAnchorId(row.key))}>
              <ArrowDownIcon className="size-4" />
              {t('adminLlm.selection.inLlmRuns')}
            </Button>
          )}
        </span>
      </div>
      {step.error && (
        <p className="whitespace-pre-wrap break-words rounded-md bg-rose-50 px-3 py-2 font-mono body-sm text-rose-700">{step.error}</p>
      )}
      {row.calls.length === 0 ? (
        <p className="body-sm text-muted-foreground">{t('adminLlm.selection.noCall')}</p>
      ) : (
        <ul className="flex flex-col gap-1" aria-label={t('adminLlm.selection.callsLabel')}>
          {row.calls.map(({ run: call }) => (
            <li key={call.id} className="flex flex-wrap items-center gap-2 body-sm">
              <LlmRunStatusDot status={call.status} />
              <Link to={`/llm/runs/${encodeURIComponent(call.id ?? '')}`} className="font-mono underline underline-offset-2">
                {call.intent ?? call.id}
              </Link>
              {call.attempt != null && call.attempt > 1 && <span className="text-muted-foreground">{t('adminLlm.timeline.attempt', { attempt: call.attempt })}</span>}
              <span className="text-muted-foreground">
                {[call.profile, call.model].filter(Boolean).join(' · ')} · {formatDurationMs(call.durationMs) ?? '-'}
              </span>
            </li>
          ))}
        </ul>
      )}
      <JsonBlock title={t('adminLlm.selection.output')} value={step.output} emptyLabel={t('adminLlm.selection.noOutput')} />
    </Card>
  );
}
