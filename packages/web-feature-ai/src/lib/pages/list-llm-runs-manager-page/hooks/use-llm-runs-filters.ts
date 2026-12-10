import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { GetLlmRunsFilter } from '@skeleton/core-api';
import { dayRangeToInstants } from '../../shared';

/** The filters of the runs list, as the address bar keeps them (a link to a filtered list is shareable). */
export type LlmRunsFilterState = {
  intent?: string;
  status?: string;
  workspace?: string;
  noWorkspace?: boolean;
  user?: string;
  /** `yyyy-MM-dd`, both days included. */
  from?: string;
  to?: string;
  /** `yes` / `no`; absent = any. */
  learning?: 'yes' | 'no';
  /** Criteria a link brings (an agent run's, a call's other attempts, a job's). */
  agentRun?: string;
  invocation?: string;
  job?: string;
};

const KEYS = [
  'intent',
  'status',
  'workspace',
  'noWorkspace',
  'user',
  'from',
  'to',
  'learning',
  'agentRun',
  'invocation',
  'job',
] as const satisfies readonly (keyof LlmRunsFilterState)[];

const readState = (params: URLSearchParams): LlmRunsFilterState => {
  const learning = params.get('learning');
  return {
    intent: params.get('intent') ?? undefined,
    status: params.get('status') ?? undefined,
    workspace: params.get('workspace') ?? undefined,
    noWorkspace: params.get('noWorkspace') === '1' || undefined,
    user: params.get('user') ?? undefined,
    from: params.get('from') ?? undefined,
    to: params.get('to') ?? undefined,
    learning: learning === 'yes' || learning === 'no' ? learning : undefined,
    agentRun: params.get('agentRun') ?? undefined,
    invocation: params.get('invocation') ?? undefined,
    job: params.get('job') ?? undefined,
  };
};

/** The API criteria for a filter state. */
export function toLlmRunsApiFilter(state: LlmRunsFilterState): GetLlmRunsFilter {
  const { from, to } = dayRangeToInstants({ from: state.from, to: state.to });
  return {
    intent: state.intent,
    status: state.status,
    organizationId: state.noWorkspace ? undefined : state.workspace,
    withoutOrganization: state.noWorkspace ? true : undefined,
    userId: state.user,
    from,
    to,
    learningAllowed: state.learning === undefined ? undefined : state.learning === 'yes',
    agentRunId: state.agentRun,
    invocationId: state.invocation,
    jobId: state.job,
  };
}

export function useLlmRunsFilters() {
  const [searchParams, setSearchParams] = useSearchParams();
  const state = useMemo(() => readState(searchParams), [searchParams]);
  const apiFilter = useMemo(() => toLlmRunsApiFilter(state), [state]);

  const update = useCallback(
    (patch: Partial<LlmRunsFilterState>) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          for (const [key, value] of Object.entries(patch)) {
            if (value === undefined || value === false || value === '') next.delete(key);
            else next.set(key, value === true ? '1' : String(value));
          }
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const clear = useCallback(() => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        KEYS.forEach((key) => next.delete(key));
        return next;
      },
      { replace: true },
    );
  }, [setSearchParams]);

  const isFiltered = KEYS.some((key) => state[key] !== undefined);

  return { state, apiFilter, update, clear, isFiltered };
}
