import { useEffect, useState } from 'react';
import { SearchIcon, XIcon } from 'lucide-react';
import { llmAgentRunStatusEnum } from '@skeleton/core-api-models';
import { useTranslation } from '@skeleton/core-translations';
import { Button, InputGroup, InputGroupAddon, InputGroupInput } from '@skeleton/web-components';
import {
  DateRangeFilter,
  FilterChip,
  OrganizationFacetFilter,
  SingleFacetFilter,
  useDebouncedValue,
  useLlmFormat,
} from '../../shared';
import { LlmAgentRunsFilterState } from '../hooks/use-llm-agent-runs-filters';

type LlmAgentRunsFiltersBarProps = {
  state: LlmAgentRunsFilterState;
  onChange: (patch: Partial<LlmAgentRunsFilterState>) => void;
  onClear: () => void;
  isFiltered: boolean;
};

export function LlmAgentRunsFiltersBar({ state, onChange, onClear, isFiltered }: LlmAgentRunsFiltersBarProps) {
  const { t } = useTranslation();
  const { agentRunStatusLabels } = useLlmFormat();
  const statusOptions = llmAgentRunStatusEnum.options.map((status) => ({
    value: status,
    label: agentRunStatusLabels[status],
  }));
  // The agent is matched exactly by the API: typed, then applied once the typing pauses.
  const [agent, setAgent] = useState(state.agent ?? '');
  const debouncedAgent = useDebouncedValue(agent.trim(), 400);
  useEffect(() => {
    if ((state.agent ?? '') !== debouncedAgent) onChange({ agent: debouncedAgent || undefined });
    // Only the typed value drives this: `state.agent` follows from it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedAgent]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <InputGroup className="h-8 w-[220px]">
        <InputGroupAddon align="inline-start">
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput
          placeholder={t('adminLlm.agentRuns.filters.agent')}
          value={agent}
          onChange={(event) => setAgent(event.target.value)}
        />
      </InputGroup>
      <SingleFacetFilter
        title={t('adminLlm.columns.status')}
        value={state.status}
        options={statusOptions}
        onChange={(status) => onChange({ status })}
      />
      <OrganizationFacetFilter value={state.workspace} onChange={(workspace) => onChange({ workspace })} />
      <DateRangeFilter value={{ from: state.from, to: state.to }} onChange={(range) => onChange(range)} />
      {state.job && <FilterChip label={t('adminLlm.columns.job')} value={state.job} onRemove={() => onChange({ job: undefined })} />}
      {isFiltered && (
        <Button
          variant="ghost"
          className="h-8 px-2 lg:px-3"
          onClick={() => {
            setAgent('');
            onClear();
          }}
        >
          {t('adminLlm.filters.reset')}
          <XIcon className="ml-1 size-4" />
        </Button>
      )}
    </div>
  );
}
