import { useMemo } from 'react';
import { XIcon } from 'lucide-react';
import { useGetLlmConfig } from '@skeleton/core-api';
import { llmRunStatusEnum } from '@skeleton/core-api-models';
import { useTranslation } from '@skeleton/core-translations';
import { Button, Label, Switch } from '@skeleton/web-components';
import {
  DateRangeFilter,
  FilterChip,
  OrganizationFacetFilter,
  SingleFacetFilter,
  UserFacetFilter,
  useLlmFormat,
} from '../../shared';
import { LlmRunsFilterState } from '../hooks/use-llm-runs-filters';

type LlmRunsFiltersBarProps = {
  state: LlmRunsFilterState;
  onChange: (patch: Partial<LlmRunsFilterState>) => void;
  onClear: () => void;
  isFiltered: boolean;
};

export function LlmRunsFiltersBar({ state, onChange, onClear, isFiltered }: LlmRunsFiltersBarProps) {
  const { t } = useTranslation();
  const { runStatusLabels } = useLlmFormat();
  const statusOptions = llmRunStatusEnum.options.map((status) => ({
    value: status,
    label: runStatusLabels[status],
  }));
  const learningOptions = [
    { value: 'yes', label: t('adminLlm.runs.filters.learningAllowed') },
    { value: 'no', label: t('adminLlm.runs.filters.learningNotAllowed') },
  ];
  // The intents come from the configuration: every declared intent, run or not yet.
  const { data: config } = useGetLlmConfig();
  const intentOptions = useMemo(
    () =>
      (config?.intents ?? [])
        .flatMap((intent) => (intent.name ? [{ value: intent.name, label: intent.name }] : []))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [config?.intents],
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      <SingleFacetFilter
        title={t('adminLlm.columns.intent')}
        value={state.intent}
        options={intentOptions}
        onChange={(intent) => onChange({ intent })}
        searchPlaceholder={t('adminLlm.filters.searchIntents')}
      />
      <SingleFacetFilter
        title={t('adminLlm.columns.status')}
        value={state.status}
        options={statusOptions}
        onChange={(status) => onChange({ status })}
      />
      {!state.noWorkspace && (
        <OrganizationFacetFilter value={state.workspace} onChange={(workspace) => onChange({ workspace })} />
      )}
      <UserFacetFilter value={state.user} onChange={(user) => onChange({ user })} />
      <SingleFacetFilter
        title={t('adminLlm.runs.filters.learning')}
        value={state.learning}
        options={learningOptions}
        onChange={(learning) => onChange({ learning: learning as LlmRunsFilterState['learning'] })}
      />
      <DateRangeFilter value={{ from: state.from, to: state.to }} onChange={(range) => onChange(range)} />
      <div className="flex h-8 items-center gap-2 px-1">
        <Switch
          id="llm-runs-no-workspace"
          checked={state.noWorkspace ?? false}
          onCheckedChange={(checked) => onChange({ noWorkspace: checked, workspace: undefined })}
        />
        <Label htmlFor="llm-runs-no-workspace" className="body">
          {t('adminLlm.common.noWorkspace')}
        </Label>
      </div>
      {state.agentRun && (
        <FilterChip label={t('adminLlm.runs.filters.agentRun')} value={state.agentRun} onRemove={() => onChange({ agentRun: undefined })} />
      )}
      {state.invocation && (
        <FilterChip label={t('adminLlm.runs.filters.call')} value={state.invocation} onRemove={() => onChange({ invocation: undefined })} />
      )}
      {state.job && <FilterChip label={t('adminLlm.columns.job')} value={state.job} onRemove={() => onChange({ job: undefined })} />}
      {isFiltered && (
        <Button variant="ghost" className="h-8 px-2 lg:px-3" onClick={onClear}>
          {t('adminLlm.filters.reset')}
          <XIcon className="ml-1 size-4" />
        </Button>
      )}
    </div>
  );
}
