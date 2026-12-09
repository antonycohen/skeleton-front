import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { GetLlmAgentRunsFilter } from '@skeleton/core-api';
import { dayRangeToInstants } from '../../shared';

/** The filters of the agent runs list, as the address bar keeps them. */
export type LlmAgentRunsFilterState = {
  workspace?: string;
  agent?: string;
  status?: string;
  /** `yyyy-MM-dd`, both days included. */
  from?: string;
  to?: string;
  /** Brought by a link (a job's agent runs). */
  job?: string;
};

const KEYS = ['workspace', 'agent', 'status', 'from', 'to', 'job'] as const satisfies readonly (keyof LlmAgentRunsFilterState)[];

export function toLlmAgentRunsApiFilter(state: LlmAgentRunsFilterState): GetLlmAgentRunsFilter {
  const { from, to } = dayRangeToInstants({ from: state.from, to: state.to });
  return {
    organizationId: state.workspace,
    agent: state.agent,
    status: state.status,
    from,
    to,
    jobId: state.job,
  };
}

export function useLlmAgentRunsFilters() {
  const [searchParams, setSearchParams] = useSearchParams();
  const state = useMemo<LlmAgentRunsFilterState>(
    () => Object.fromEntries(KEYS.flatMap((key) => (searchParams.get(key) ? [[key, searchParams.get(key)]] : []))),
    [searchParams],
  );
  const apiFilter = useMemo(() => toLlmAgentRunsApiFilter(state), [state]);

  const update = useCallback(
    (patch: Partial<LlmAgentRunsFilterState>) =>
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          for (const [key, value] of Object.entries(patch)) {
            if (value) next.set(key, value);
            else next.delete(key);
          }
          return next;
        },
        { replace: true },
      ),
    [setSearchParams],
  );

  const clear = useCallback(
    () =>
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          KEYS.forEach((key) => next.delete(key));
          return next;
        },
        { replace: true },
      ),
    [setSearchParams],
  );

  const isFiltered = KEYS.some((key) => state[key] !== undefined);

  return { state, apiFilter, update, clear, isFiltered };
}
