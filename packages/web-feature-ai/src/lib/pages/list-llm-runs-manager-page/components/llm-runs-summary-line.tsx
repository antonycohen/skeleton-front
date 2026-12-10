import { ReactNode } from 'react';
import { GetLlmRunsFilter, useGetLlmRunsSummary } from '@skeleton/core-api';
import { useTranslation } from '@skeleton/core-translations';
import { useLlmFormat } from '../../shared';

/**
 * The totals of every run the filters match, whatever the page shown: how much an intent, a
 * workspace or a user cost. Runs without a cost (failed attempts) are said apart.
 */
export function LlmRunsSummaryLine({ filters }: { filters: GetLlmRunsFilter }) {
  const { t, tNode } = useTranslation();
  const { formatCostUsd, formatNumber, formatTokens } = useLlmFormat();
  const { data: summary, isLoading, error } = useGetLlmRunsSummary(filters);

  if (error) {
    return (
      <p className="body-sm text-destructive">
        {t('adminLlm.runs.summary.error', { message: error.error ?? error.message })}
      </p>
    );
  }
  if (isLoading || !summary) {
    return <p className="body-sm text-muted-foreground">{t('adminLlm.runs.summary.loading')}</p>;
  }
  return (
    <p className="body text-foreground">
      {tNode('adminLlm.runs.summary.runs', {
        count: summary.runs,
        formatted: formatNumber(summary.runs),
        strong: (chunks: ReactNode) => <span className="font-medium">{chunks}</span>,
      })}
      <span className="text-muted-foreground"> · </span>
      <span className="font-medium">{formatCostUsd(summary.costUsd)}</span>
      <span className="text-muted-foreground"> · </span>
      {t('adminLlm.runs.summary.tokens', {
        input: formatTokens(summary.inputTokens),
        output: formatTokens(summary.outputTokens),
      })}
      {summary.unpricedRuns > 0 && (
        <span className="body-sm text-muted-foreground">
          {' '}
          {t('adminLlm.runs.summary.unpriced', { count: formatNumber(summary.unpricedRuns) })}
        </span>
      )}
    </p>
  );
}
