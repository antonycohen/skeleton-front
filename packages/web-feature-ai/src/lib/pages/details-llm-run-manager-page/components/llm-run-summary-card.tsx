import { ReadLlmRun } from '@skeleton/core-api-models';
import { useTranslation } from '@skeleton/core-translations';
import { Badge, Card, CardTitle, EntityRef } from '@skeleton/web-components';
import { shortId } from '@skeleton/core-utils';
import { DetailList, DetailRow, LlmRunStatusBadge, useLlmFormat } from '../../shared';

/** Everything the run row says about the call: what ran, for whom, at what cost. */
export function LlmRunSummaryCard({ run }: { run: ReadLlmRun }) {
  const { t } = useTranslation();
  const { formatCostUsd, formatDurationMs, formatLlmBytes, formatLlmDate, formatLlmUser, formatTokens, modalityLabel } =
    useLlmFormat();
  const yesNo = (value: boolean | null | undefined) => (value == null ? null : value ? t('common.yes') : t('common.no'));
  return (
    <Card className="gap-4 px-6">
      <CardTitle>{t('adminLlm.run.summary.title')}</CardTitle>
      <DetailList>
        <DetailRow label={t('adminLlm.columns.status')}>
          <LlmRunStatusBadge status={run.status} />
        </DetailRow>
        <DetailRow label={t('adminLlm.columns.created')}>{formatLlmDate(run.createdAt)}</DetailRow>
        <DetailRow
          label={t('adminLlm.columns.intent')}
          linkTo={run.intentVersionId ? `/llm/intents/${run.intentVersionId}` : null}
        >
          {run.intent ? `${run.intent}${run.intentVersion != null ? ` · v${run.intentVersion}` : ''}` : null}
        </DetailRow>
        <DetailRow label={t('adminLlm.columns.duration')}>{formatDurationMs(run.durationMs)}</DetailRow>
        <DetailRow label={t('adminLlm.run.summary.profile')}>{run.profile}</DetailRow>
        <DetailRow label={t('adminLlm.run.summary.providerModel')}>
          {run.provider || run.model ? `${run.provider ?? '-'} · ${run.model ?? '-'}` : null}
        </DetailRow>
        <DetailRow label={t('adminLlm.run.summary.effort')}>{run.effort}</DetailRow>
        <DetailRow label={t('adminLlm.columns.modality')}>
          {run.modality ? (
            <span className="inline-flex items-center gap-1.5">
              <Badge variant="outline">{modalityLabel(run.modality)}</Badge>
              {run.structuredOutput && <Badge variant="secondary">{t('adminLlm.common.structured')}</Badge>}
              {run.streaming && <Badge variant="secondary">{t('adminLlm.run.summary.streaming')}</Badge>}
            </span>
          ) : null}
        </DetailRow>
        <DetailRow label={t('adminLlm.columns.workspace')}>
          {run.organizationId ? (
            <EntityRef kind="workspace" id={run.organizationId} name={run.organization?.name} />
          ) : (
            t('adminLlm.common.noWorkspace')
          )}
        </DetailRow>
        <DetailRow label={t('adminLlm.columns.user')}>
          {run.userId ? <EntityRef kind="user" id={run.userId} name={formatLlmUser(run.user)} /> : null}
        </DetailRow>
        <DetailRow label={t('adminLlm.agentRun.contextSource')}>{run.contextSource}</DetailRow>
        <DetailRow label={t('adminLlm.columns.job')}>{run.jobId ? <EntityRef kind="job" id={run.jobId} /> : null}</DetailRow>
        <DetailRow label={t('adminLlm.agentRun.conversation')} mono>
          {run.conversationId}
        </DetailRow>
        <DetailRow label={t('adminLlm.runs.filters.call')} mono linkTo={run.invocationId ? `/llm/runs?invocation=${run.invocationId}` : null}>
          {run.invocationId
            ? `${shortId(run.invocationId)}… · ${t('adminLlm.timeline.attempt', { attempt: run.attempt ?? '-' })}`
            : null}
        </DetailRow>
        <DetailRow label={t('adminLlm.columns.tokensInOut')}>
          {`${formatTokens(run.inputTokens)} / ${formatTokens(run.outputTokens)}`}
        </DetailRow>
        <DetailRow label={t('adminLlm.run.summary.cacheReadWrite')}>
          {`${formatTokens(run.cacheReadTokens)} / ${formatTokens(run.cacheWriteTokens)}`}
        </DetailRow>
        <DetailRow label={t('adminLlm.columns.cost')}>
          {run.costUsd != null
            ? `${formatCostUsd(run.costUsd)}${run.costSource ? ` (${run.costSource})` : ''}`
            : null}
        </DetailRow>
        <DetailRow label={t('adminLlm.run.summary.learningAllowed')}>{yesNo(run.learningAllowed)}</DetailRow>
        <DetailRow label={t('adminLlm.run.payload')}>
          {run.payloadBytes != null
            ? `${formatLlmBytes(run.payloadBytes)} · ${run.payloadStored ? t('adminLlm.run.summary.inStorage') : t('adminLlm.run.summary.inline')}`
            : null}
        </DetailRow>
        <DetailRow label={t('adminLlm.run.summary.payloadSha')} mono>
          {run.payloadSha256 ? `${run.payloadSha256.slice(0, 16)}…` : null}
        </DetailRow>
      </DetailList>
    </Card>
  );
}
