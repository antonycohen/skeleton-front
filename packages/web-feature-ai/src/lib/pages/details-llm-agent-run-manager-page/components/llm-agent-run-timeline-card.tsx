import { KeyboardEvent, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ReadLlmAgentRun, ReadLlmRun } from '@skeleton/core-api-models';
import { TFunction, useTranslation } from '@skeleton/core-translations';
import { cn } from '@skeleton/core-utils';
import { Card, CardDescription, CardTitle, Tooltip, TooltipContent, TooltipTrigger } from '@skeleton/web-components';
import { LlmFormat, useLlmFormat } from '../../shared';
import {
  AgentRunTimeline,
  formatTimelineDuration,
  moveTimelineSelection,
  sameTimelineSelection,
  TimelineCall,
  TimelineSelection,
  TimelineStepRow,
  timelineSelections,
} from '../agent-run-timeline';

const GRID = 'grid grid-cols-[minmax(9rem,13rem)_minmax(0,1fr)_4.5rem] items-center';
const LISTBOX_ID = 'agent-run-timeline';

/** The DOM id of a row, for `aria-activedescendant`. */
const optionId = (selection: TimelineSelection) =>
  `${LISTBOX_ID}-${selection.kind === 'step' ? `step-${selection.key.replace(/[^a-zA-Z0-9_-]/g, '_')}` : selection.kind}`;

const callTooltip = (run: ReadLlmRun, t: TFunction, format: LlmFormat) =>
  [
    run.intent ?? t('adminLlm.timeline.llmCall'),
    [run.profile, run.model].filter(Boolean).join(' · '),
    format.formatDurationMs(run.durationMs),
    run.status ? (format.runStatusLabels[run.status] ?? run.status) : null,
    run.attempt != null && run.attempt > 1 ? t('adminLlm.timeline.attempt', { attempt: run.attempt }) : null,
  ]
    .filter(Boolean)
    .join(' — ');

function Gridlines({ timeline }: { timeline: AgentRunTimeline }) {
  return (
    <>
      {timeline.ticks.slice(1).map((tick) => (
        <span
          key={tick.ms}
          aria-hidden
          className="absolute inset-y-0 w-px bg-border-subtle"
          style={{ left: `${tick.left}%` }}
        />
      ))}
    </>
  );
}

function CallBar({ call }: { call: TimelineCall }) {
  const { t } = useTranslation();
  const format = useLlmFormat();
  const tooltip = callTooltip(call.run, t, format);
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* Out of the tab order: the selected step's panel lists the same calls as links. */}
        <Link
          to={`/llm/runs/${encodeURIComponent(call.run.id ?? '')}`}
          tabIndex={-1}
          aria-label={t('adminLlm.timeline.callLabel', { details: tooltip })}
          onClick={(event) => event.stopPropagation()}
          className={cn(
            'absolute top-[9px] z-10 h-3 min-w-[3px] rounded-[3px] hover:ring-2 hover:ring-foreground/30',
            call.failed ? 'bg-red-600' : 'bg-violet-600',
          )}
          style={{ left: `${call.left}%`, width: `${call.width}%` }}
        />
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  );
}

type RowProps = {
  selection: TimelineSelection;
  selected: boolean;
  onSelect: (selection: TimelineSelection) => void;
  label: React.ReactNode;
  title?: string;
  pseudo?: boolean;
  lane?: React.ReactNode;
  duration?: string;
};

function Row({ selection, selected, onSelect, label, title, pseudo = false, lane, duration }: RowProps) {
  return (
    // Options of the listbox: the listbox holds the focus and names the active one (↑ ↓).
    <div
      id={optionId(selection)}
      role="option"
      aria-selected={selected}
      title={title}
      onClick={() => onSelect(selection)}
      className={cn(
        GRID,
        'h-[30px] cursor-pointer border-b border-border-subtle hover:bg-muted/50',
        selected && 'bg-primary/10 shadow-[inset_3px_0_0_var(--color-primary)] hover:bg-primary/10',
      )}
    >
      <span
        className={cn(
          'truncate pr-3 pl-4 body-sm',
          pseudo ? 'font-medium text-muted-foreground' : 'font-mono text-foreground',
        )}
      >
        {label}
      </span>
      <span className="relative h-full">{lane}</span>
      <span className="pr-3 text-right body-sm tabular-nums text-muted-foreground">{duration}</span>
    </div>
  );
}

function StepLane({ row, timeline }: { row: TimelineStepRow; timeline: AgentRunTimeline }) {
  return (
    <>
      <Gridlines timeline={timeline} />
      <span
        aria-hidden
        className={cn(
          'absolute top-[9px] h-3 min-w-[3px] rounded-[3px]',
          row.failed ? 'bg-red-200 dark:bg-red-900' : 'bg-slate-300 dark:bg-slate-600',
          row.running &&
            'border border-dashed border-slate-500 bg-[repeating-linear-gradient(-45deg,transparent_0_6px,rgba(100,116,139,0.25)_6px_12px)]',
        )}
        style={{ left: `${row.left}%`, width: `${row.width}%` }}
      />
      {row.calls.map((call) => (
        <CallBar key={call.run.id} call={call} />
      ))}
    </>
  );
}

type TimelineCardProps = {
  run: ReadLlmAgentRun;
  timeline: AgentRunTimeline;
  selection: TimelineSelection | null;
  onSelect: (selection: TimelineSelection) => void;
};

/**
 * The run as a waterfall, like the local Studio's Agent Runs: its input, each step execution in the order it
 * started (its span in grey, its LLM calls in purple, failures in red), its final state. A row
 * selects what the panel under it shows; ↑ ↓ move between rows while the timeline has the focus.
 */
export function LlmAgentRunTimelineCard({ run, timeline, selection, onSelect }: TimelineCardProps) {
  const { t, tNode } = useTranslation();
  const { decimal } = useLlmFormat();
  const running = t('adminLlm.timeline.running');
  const hasFinalState = run.status !== 'running';
  const selections = useMemo(() => timelineSelections(timeline.rows, hasFinalState), [timeline.rows, hasFinalState]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const next = moveTimelineSelection(selections, selection, event.key === 'ArrowDown' ? 1 : -1);
    if (next) {
      onSelect(next);
      document.getElementById(optionId(next))?.scrollIntoView({ block: 'nearest' });
    }
  };

  const isSelected = (candidate: TimelineSelection) => sameTimelineSelection(candidate, selection);

  return (
    <Card className="gap-0 overflow-hidden px-0 pb-0">
      <div className="flex flex-col gap-1 px-6 pb-4">
        <CardTitle>{t('adminLlm.timeline.title')}</CardTitle>
        <CardDescription>
          {tNode('adminLlm.timeline.description', {
            count: timeline.rows.length,
            duration: formatTimelineDuration(timeline.totalMs, decimal),
          })}
        </CardDescription>
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-[640px]">
          <div className={cn(GRID, 'h-[30px] border-y border-border-subtle text-muted-foreground')} aria-hidden>
            <span />
            <span className="relative h-full">
              {timeline.ticks.map((tick, index) => (
                <span
                  key={tick.ms}
                  className={cn('absolute top-2 whitespace-nowrap text-[11px] tabular-nums', index > 0 && '-translate-x-1/2')}
                  style={{ left: `${tick.left}%` }}
                >
                  {tick.label}
                </span>
              ))}
            </span>
            <span />
          </div>
          <div
            id={LISTBOX_ID}
            role="listbox"
            tabIndex={0}
            aria-label={t('adminLlm.timeline.listLabel')}
            aria-activedescendant={selection ? optionId(selection) : undefined}
            onKeyDown={handleKeyDown}
            className="outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset"
          >
            <Row
              selection={{ kind: 'inputs' }}
              selected={isSelected({ kind: 'inputs' })}
              onSelect={onSelect}
              pseudo
              label={run.parentRunId ? t('adminLlm.timeline.replayedInput') : t('adminLlm.timeline.runInput')}
            />
            {timeline.rows.map((row) => {
              const rowSelection: TimelineSelection = { kind: 'step', key: row.key };
              const duration = row.failed ? t('adminLlm.timeline.failed') : formatTimelineDuration(row.durationMs, decimal);
              const name = `${row.step}${row.executionLabel ? ` ${row.executionLabel}` : ''}`;
              return (
                <Row
                  key={row.key}
                  selection={rowSelection}
                  selected={isSelected(rowSelection)}
                  onSelect={onSelect}
                  title={t('adminLlm.timeline.rowTitle', { name, duration: row.running ? running : duration, calls: row.calls.length })}
                  label={
                    <>
                      {row.step}
                      {row.executionLabel && <span className="text-muted-foreground"> {row.executionLabel}</span>}
                    </>
                  }
                  lane={<StepLane row={row} timeline={timeline} />}
                  duration={row.running ? running : duration}
                />
              );
            })}
            {hasFinalState && (
              <Row selection={{ kind: 'final' }} selected={isSelected({ kind: 'final' })} onSelect={onSelect} pseudo label={t('adminLlm.timeline.finalState')} />
            )}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4 px-6 py-3 body-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <i aria-hidden className="inline-block h-2 w-[18px] rounded-sm bg-slate-300 dark:bg-slate-600" />
          {t('adminLlm.timeline.legend.step')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i aria-hidden className="inline-block h-2 w-[18px] rounded-sm bg-violet-600" />
          {t('adminLlm.timeline.llmCall')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i aria-hidden className="inline-block h-2 w-[18px] rounded-sm bg-red-600" />
          {t('adminLlm.timeline.legend.failed')}
        </span>
        <span className="ml-auto">{t('adminLlm.timeline.legend.keyboard')}</span>
      </div>
    </Card>
  );
}
