import { describe, expect, it } from 'vitest';
import type { ReadLlmAgentRunStep, ReadLlmRun } from '@skeleton/core-api-models';
import {
  buildAgentRunTimeline,
  formatTimelineDuration,
  moveTimelineSelection,
  timelineSelections,
  timelineTickStep,
} from './agent-run-timeline';

const T0 = Date.parse('2026-10-21T10:00:00Z');
const at = (seconds: number) => new Date(T0 + seconds * 1000).toISOString();

const step = (name: string, startS: number, endS: number | null, overrides: Partial<ReadLlmAgentRunStep> = {}) =>
  ({
    id: null,
    step: name,
    execution: 1,
    status: endS === null ? 'RUNNING' : 'SUCCEEDED',
    endedAt: endS === null ? null : at(endS),
    durationMs: endS === null ? null : (endS - startS) * 1000,
    ...overrides,
  }) as ReadLlmAgentRunStep;

const call = (id: string, stepName: string | null, startS: number, durationS: number, overrides: Partial<ReadLlmRun> = {}) =>
  ({
    id,
    agentStep: stepName,
    agentStepExecution: stepName ? 1 : null,
    createdAt: at(startS),
    durationMs: durationS * 1000,
    status: 'succeeded',
    ...overrides,
  }) as ReadLlmRun;

const run = { startedAt: at(0), endedAt: at(100), durationMs: 100_000, status: 'succeeded' as const };

describe('buildAgentRunTimeline', () => {
  it('places each step from its end minus its duration, in start order, as % of the run', () => {
    const timeline = buildAgentRunTimeline(run, [step('b', 50, 100), step('a', 0, 10)], []);

    expect(timeline.totalMs).toBe(100_000);
    expect(timeline.rows.map((row) => [row.step, row.left, row.width, row.durationMs])).toEqual([
      ['a', 0, 10, 10_000],
      ['b', 50, 50, 50_000],
    ]);
  });

  it("puts a step's calls on its row from their start (createdAt), a failed attempt in red", () => {
    const timeline = buildAgentRunTimeline(run, [step('a', 0, 40)], [
      call('c2', 'a', 20, 10),
      call('c1', 'a', 5, 10, { status: 'failed' }),
      call('outside', null, 90, 5),
    ]);

    expect(timeline.rows[0].calls.map((c) => [c.run.id, c.left, c.width, c.failed])).toEqual([
      ['c1', 5, 10, true],
      ['c2', 20, 10, false],
    ]);
  });

  it('labels the executions of a step that ran more than once, keeps parallel steps in API order', () => {
    const timeline = buildAgentRunTimeline(run, [
      step('loop', 0, 10),
      step('x', 10, 20),
      step('y', 10, 30),
      step('loop', 30, 40, { execution: 2 }),
    ], []);

    expect(timeline.rows.map((row) => `${row.step}${row.executionLabel ?? ''}`)).toEqual(['loop#1', 'x', 'y', 'loop#2']);
    expect(timeline.rows.map((row) => row.key)).toEqual(['loop#1', 'x#1', 'y#1', 'loop#2']);
  });

  it('draws a running step from its first call to now, on the axis of a running run', () => {
    const now = T0 + 60_000;
    const timeline = buildAgentRunTimeline(
      { startedAt: at(0), endedAt: null, durationMs: null, status: 'running' },
      [step('done', 0, 20), step('busy', 0, null)],
      [call('c', 'busy', 30, 5)],
      now,
    );

    const busy = timeline.rows.find((row) => row.step === 'busy');
    expect(timeline.totalMs).toBe(60_000);
    expect(busy).toMatchObject({ running: true, left: 50, width: 50, durationMs: 30_000 });
  });

  it('stretches the axis to whatever ended after the recorded end, and never divides by zero', () => {
    expect(buildAgentRunTimeline(run, [step('late', 90, 120)], []).totalMs).toBe(120_000);
    expect(buildAgentRunTimeline({ ...run, endedAt: at(0), durationMs: 0 }, [], []).totalMs).toBe(1);
  });

  it('ticks the axis at an interval that leaves at most five of them', () => {
    const timeline = buildAgentRunTimeline(run, [], []);
    expect(timeline.ticks.map((tick) => tick.label)).toEqual(['0', '30 s', '1 min', '1.5 min']);
    expect(timeline.ticks.map((tick) => tick.left)).toEqual([0, 30, 60, 90]);
  });
});

describe('formatting and ticks', () => {
  it('formats durations for an axis and a row', () => {
    expect(formatTimelineDuration(0)).toBe('0');
    expect(formatTimelineDuration(850)).toBe('850 ms');
    expect(formatTimelineDuration(1_000)).toBe('1.0 s');
    expect(formatTimelineDuration(13_200)).toBe('13 s');
    expect(formatTimelineDuration(60_000)).toBe('1 min');
    expect(formatTimelineDuration(72_000)).toBe('1.2 min');
    expect(formatTimelineDuration(7_200_000)).toBe('2 h');
  });

  it('picks the tick interval', () => {
    expect(timelineTickStep(4_000)).toBe(1_000);
    expect(timelineTickStep(75_000)).toBe(15_000);
    expect(timelineTickStep(241_000)).toBe(60_000);
  });
});

describe('keyboard selection', () => {
  const rows = buildAgentRunTimeline(run, [step('a', 0, 10), step('b', 10, 20)], []).rows;
  const selections = timelineSelections(rows, true);

  it('lists the input, the steps, then the final state', () => {
    expect(selections).toEqual([{ kind: 'inputs' }, { kind: 'step', key: 'a#1' }, { kind: 'step', key: 'b#1' }, { kind: 'final' }]);
    const withoutFinal = timelineSelections(rows, false);
    expect(withoutFinal[withoutFinal.length - 1]).toEqual({ kind: 'step', key: 'b#1' });
  });

  it('moves up and down, and stays put at the ends', () => {
    expect(moveTimelineSelection(selections, { kind: 'inputs' }, 1)).toEqual({ kind: 'step', key: 'a#1' });
    expect(moveTimelineSelection(selections, { kind: 'step', key: 'b#1' }, 1)).toEqual({ kind: 'final' });
    expect(moveTimelineSelection(selections, { kind: 'final' }, 1)).toEqual({ kind: 'final' });
    expect(moveTimelineSelection(selections, { kind: 'inputs' }, -1)).toEqual({ kind: 'inputs' });
    expect(moveTimelineSelection(selections, null, 1)).toEqual({ kind: 'inputs' });
  });
});
