import { ReadLlmAgentRun, ReadLlmAgentRunStep, ReadLlmRun } from '@skeleton/core-api-models';
import type { LlmDecimalFormat } from '../shared/llm/llm-format';
import { stepKey } from './agent-run-steps';

/*
 * The layout of an agent run's timeline (waterfall), as the local Studio draws it: one row per
 * step execution in the order they started, each with the step's span and its LLM calls inside,
 * on a time axis from the run's start to its end. Positions are percentages of the run's span, so
 * the view only has to place them.
 */

/** One LLM call (one attempt) on its step's row. */
export type TimelineCall = {
  run: ReadLlmRun;
  /** Offset from the run's start, and length, as % of the run's span. */
  left: number;
  width: number;
  failed: boolean;
};

export type TimelineStepRow = {
  /** The step execution's identity (`stepKey`): what the page selects. */
  key: string;
  step: string;
  execution: number | null;
  /** `#2` when the step ran more than once, else null. */
  executionLabel: string | null;
  status: string | null;
  failed: boolean;
  /** Still running (no end recorded): drawn up to the run's end, dashed. */
  running: boolean;
  left: number;
  width: number;
  /** The step's own duration (to its end, or to the run's end while it runs). */
  durationMs: number;
  calls: TimelineCall[];
};

export type TimelineTick = { ms: number; left: number; label: string };

export type AgentRunTimeline = {
  totalMs: number;
  ticks: TimelineTick[];
  rows: TimelineStepRow[];
};

const parse = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
};

const TICK_STEPS = [100, 250, 500, 1_000, 2_000, 5_000, 10_000, 15_000, 30_000, 60_000, 120_000, 300_000, 600_000, 1_800_000, 3_600_000];

/** The tick interval: the smallest that leaves at most five intervals on the axis. */
export function timelineTickStep(totalMs: number): number {
  return TICK_STEPS.find((step) => step >= totalMs / 5) ?? TICK_STEPS[TICK_STEPS.length - 1];
}

const englishDecimal: LlmDecimalFormat = (value, min, max) =>
  value.toLocaleString('en', { minimumFractionDigits: min, maximumFractionDigits: max });

/**
 * `0`, `850 ms`, `1.0 s`, `13 s`, `1 min`, `1.2 min`, `2 h`: short enough for an axis and a row.
 * The numbers follow `decimal` (the reader's locale); the unit symbols are the same in every language.
 */
export function formatTimelineDuration(ms: number, decimal: LlmDecimalFormat = englishDecimal): string {
  if (ms <= 0) return '0';
  if (ms < 1_000) return `${decimal(Math.round(ms), 0, 0)} ms`;
  if (ms < 9_950) return `${decimal(ms / 1_000, 1, 1)} s`;
  if (ms < 59_500) return `${decimal(Math.round(ms / 1_000), 0, 0)} s`;
  if (ms < 3_600_000) return `${decimal(ms / 60_000, 0, 1)} min`;
  return `${decimal(ms / 3_600_000, 0, 1)} h`;
}

/** A call's span: `createdAt` is when it started (a failed fallback attempt included). */
const callSpan = (run: ReadLlmRun): [number, number] | null => {
  const start = parse(run.createdAt);
  return start === null ? null : [start, start + Math.max(0, run.durationMs ?? 0)];
};

/** A finished step's span: it started `durationMs` before it ended. */
const finishedStepSpan = (step: ReadLlmAgentRunStep): [number, number] | null => {
  const end = parse(step.endedAt);
  return end === null ? null : [end - Math.max(0, step.durationMs ?? 0), end];
};

/**
 * The timeline of an agent run. `now` ends the axis of a run still running. A step still running
 * (no end) starts at its first LLM call, or at the run's start without one, and goes on to the
 * axis's end. LLM calls made outside any recorded step are not drawn (the LLM runs card lists them).
 */
export function buildAgentRunTimeline(
  run: Pick<ReadLlmAgentRun, 'startedAt' | 'endedAt' | 'durationMs' | 'status'>,
  steps: ReadLlmAgentRunStep[],
  llmRuns: ReadLlmRun[],
  now: number = Date.now(),
  decimal: LlmDecimalFormat = englishDecimal,
): AgentRunTimeline {
  const callSpans = llmRuns.flatMap((call) => {
    const span = callSpan(call);
    return span ? [{ call, span }] : [];
  });
  const stepSpans = steps.flatMap((step) => {
    const span = finishedStepSpan(step);
    return span ? [span] : [];
  });

  const starts = [...stepSpans.map(([start]) => start), ...callSpans.map(({ span }) => span[0])];
  const ends = [...stepSpans.map(([, end]) => end), ...callSpans.map(({ span }) => span[1])];
  const runStart = parse(run.startedAt) ?? (starts.length ? Math.min(...starts) : now);
  const recordedEnd =
    parse(run.endedAt) ??
    (run.status === 'running' ? now : run.durationMs != null ? runStart + run.durationMs : runStart);
  // What was recorded wins, but nothing drawn may overflow the axis.
  const runEnd = Math.max(recordedEnd, ...ends);
  const totalMs = Math.max(1, runEnd - runStart);
  const pct = (ms: number) => Math.min(100, Math.max(0, (100 * ms) / totalMs));

  const tickStep = timelineTickStep(totalMs);
  const ticks: TimelineTick[] = [];
  for (let ms = 0; ms <= totalMs; ms += tickStep) {
    ticks.push({ ms, left: pct(ms), label: formatTimelineDuration(ms, decimal) });
  }

  const executions = new Map<string, number>();
  for (const step of steps) executions.set(step.step ?? '', (executions.get(step.step ?? '') ?? 0) + 1);

  const callsByStep = new Map<string, { call: ReadLlmRun; span: [number, number] }[]>();
  for (const entry of callSpans) {
    if (!entry.call.agentStep) continue;
    const key = stepKey(entry.call.agentStep, entry.call.agentStepExecution);
    callsByStep.set(key, [...(callsByStep.get(key) ?? []), entry]);
  }

  const rows = steps
    .map((step, index) => {
      const key = stepKey(step.step, step.execution);
      const calls = (callsByStep.get(key) ?? []).sort((a, b) => a.span[0] - b.span[0]);
      const finished = finishedStepSpan(step);
      const running = finished === null;
      const start = finished ? finished[0] : (calls[0]?.span[0] ?? runStart);
      const end = finished ? finished[1] : runEnd;
      const row: TimelineStepRow = {
        key,
        step: step.step ?? '?',
        execution: step.execution ?? null,
        executionLabel: (executions.get(step.step ?? '') ?? 0) > 1 && step.execution != null ? `#${step.execution}` : null,
        status: step.status ?? null,
        failed: step.status?.toLowerCase() === 'failed',
        running,
        left: pct(start - runStart),
        width: Math.max(0, pct(end - runStart) - pct(start - runStart)),
        durationMs: Math.max(0, end - start),
        calls: calls.map(({ call, span }) => ({
          run: call,
          left: pct(span[0] - runStart),
          width: Math.max(0, pct(span[1] - runStart) - pct(span[0] - runStart)),
          failed: call.status === 'failed' || call.status === 'cancelled',
        })),
      };
      return { row, start, index };
    })
    // In the order they started; the API's order breaks ties (parallel steps started together).
    .sort((a, b) => a.start - b.start || a.index - b.index)
    .map(({ row }) => row);

  return { totalMs, ticks, rows };
}

/** What the timeline can select: the run's input, a step execution (by key), the final state. */
export type TimelineSelection = { kind: 'inputs' } | { kind: 'final' } | { kind: 'step'; key: string };

export const sameTimelineSelection = (a: TimelineSelection | null, b: TimelineSelection | null) =>
  !!a && !!b && a.kind === b.kind && (a.kind !== 'step' || (b.kind === 'step' && a.key === b.key));

/** The selections in row order: the input, the steps, and the final state once the run ended. */
export function timelineSelections(rows: TimelineStepRow[], hasFinalState: boolean): TimelineSelection[] {
  return [
    { kind: 'inputs' },
    ...rows.map((row): TimelineSelection => ({ kind: 'step', key: row.key })),
    ...(hasFinalState ? [{ kind: 'final' } as const] : []),
  ];
}

/** The selection ↑ (-1) or ↓ (+1) moves to, staying on the first or last row at the ends. */
export function moveTimelineSelection(
  selections: TimelineSelection[],
  current: TimelineSelection | null,
  delta: -1 | 1,
): TimelineSelection | null {
  if (selections.length === 0) return null;
  const at = selections.findIndex((selection) => sameTimelineSelection(selection, current));
  if (at === -1) return selections[delta === 1 ? 0 : selections.length - 1];
  return selections[Math.max(0, Math.min(selections.length - 1, at + delta))];
}
