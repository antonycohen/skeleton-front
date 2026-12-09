import { ReadLlmAgentRunStep, ReadLlmRun } from '@skeleton/core-api-models';

/** A step execution's identity: the same step can run several times. */
export const stepKey = (step: string | null | undefined, execution: number | null | undefined) =>
  `${step ?? ''}#${execution ?? ''}`;

export type LlmRunsGroup = {
  key: string;
  step: string | null;
  execution: number | null;
  runs: ReadLlmRun[];
};

/**
 * The agent run's LLM runs grouped per step execution, in the order the steps ran; runs made
 * outside any recorded step come last. Each group keeps its runs in time order.
 */
export function groupLlmRunsBySteps(steps: ReadLlmAgentRunStep[], runs: ReadLlmRun[]): LlmRunsGroup[] {
  const byKey = new Map<string, LlmRunsGroup>();
  for (const run of [...runs].sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? ''))) {
    const key = stepKey(run.agentStep, run.agentStepExecution);
    const group = byKey.get(key) ?? {
      key,
      step: run.agentStep ?? null,
      execution: run.agentStepExecution ?? null,
      runs: [],
    };
    group.runs.push(run);
    byKey.set(key, group);
  }
  const ordered: LlmRunsGroup[] = [];
  for (const step of steps) {
    const group = byKey.get(stepKey(step.step, step.execution));
    if (group) {
      ordered.push(group);
      byKey.delete(group.key);
    }
  }
  return [...ordered, ...byKey.values()];
}
