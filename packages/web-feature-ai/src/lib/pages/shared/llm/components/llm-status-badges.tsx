import { ThumbsDownIcon, ThumbsUpIcon } from 'lucide-react';
import { LlmAgentRunStatus, LlmRunStatus } from '@skeleton/core-api-models';
import { BadgeStatus } from '@skeleton/web-components';
import { useTranslation } from '@skeleton/core-translations';
import { llmAgentRunStatusVariants, llmRunStatusVariants, llmStepStatusVariant } from '../llm-format';
import { useLlmFormat } from '../use-llm-format';

export function LlmRunStatusBadge({ status }: { status: LlmRunStatus | null | undefined }) {
  const { runStatusLabels } = useLlmFormat();
  if (!status) return <span className="text-muted-foreground">-</span>;
  return <BadgeStatus variant={llmRunStatusVariants[status]}>{runStatusLabels[status] ?? status}</BadgeStatus>;
}

const STATUS_DOT_COLOURS: Record<LlmRunStatus, string> = {
  succeeded: 'bg-emerald-500',
  failed: 'bg-red-500',
  cancelled: 'bg-muted-foreground',
};

/** A run's status as a coloured dot, for a dense list: the label is its tooltip and its accessible name. */
export function LlmRunStatusDot({ status }: { status: LlmRunStatus | null | undefined }) {
  const { runStatusLabels } = useLlmFormat();
  if (!status) return null;
  return (
    <span
      role="img"
      aria-label={runStatusLabels[status] ?? status}
      title={runStatusLabels[status] ?? status}
      className={`inline-block size-2 shrink-0 rounded-full ${STATUS_DOT_COLOURS[status] ?? 'bg-muted-foreground'}`}
    />
  );
}

export function LlmAgentRunStatusBadge({ status }: { status: LlmAgentRunStatus | null | undefined }) {
  const { agentRunStatusLabels } = useLlmFormat();
  if (!status) return <span className="text-muted-foreground">-</span>;
  return <BadgeStatus variant={llmAgentRunStatusVariants[status]}>{agentRunStatusLabels[status] ?? status}</BadgeStatus>;
}

/** A step's status is free text: the ones agent runs share get their label, any other shows as sent. */
export function LlmStepStatusBadge({ status }: { status: string | null | undefined }) {
  const { agentRunStatusLabels } = useLlmFormat();
  if (!status) return <span className="text-muted-foreground">-</span>;
  const lower = status.toLowerCase();
  const label = lower in agentRunStatusLabels ? agentRunStatusLabels[lower as LlmAgentRunStatus] : null;
  return (
    <BadgeStatus variant={llmStepStatusVariant(status)}>
      {label ?? <span className="capitalize">{lower}</span>}
    </BadgeStatus>
  );
}

/** 👍 / 👎 counts of a run, from every rater; a dash when nobody rated it. */
export function LlmRatingCounts({ up, down }: { up: number | null | undefined; down: number | null | undefined }) {
  const { t } = useTranslation();
  if (!up && !down) return <span className="text-muted-foreground">-</span>;
  return (
    <span className="inline-flex items-center gap-3 body-sm">
      <span className="inline-flex items-center gap-1 text-emerald-600" aria-label={t('adminLlm.rating.thumbsUpCount', { count: up ?? 0 })}>
        <ThumbsUpIcon className="size-3.5" />
        {up ?? 0}
      </span>
      <span className="inline-flex items-center gap-1 text-rose-600" aria-label={t('adminLlm.rating.thumbsDownCount', { count: down ?? 0 })}>
        <ThumbsDownIcon className="size-3.5" />
        {down ?? 0}
      </span>
    </span>
  );
}
