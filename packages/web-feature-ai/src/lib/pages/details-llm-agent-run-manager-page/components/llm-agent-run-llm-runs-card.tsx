import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { ReadLlmAgentRunStep, ReadLlmRun } from '@skeleton/core-api-models';
import {
  Card,
  CardDescription,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@skeleton/web-components';
import { useTranslation } from '@skeleton/core-translations';
import { cn } from '@skeleton/core-utils';
import { LlmRunStatusBadge, useLlmFormat } from '../../shared';
import { groupLlmRunsBySteps } from '../agent-run-steps';
import { stepLlmRunsAnchorId } from './llm-agent-run-selection-panel';

const COLUMN_COUNT = 7;

type LlmAgentRunLlmRunsCardProps = {
  steps: ReadLlmAgentRunStep[];
  llmRuns: ReadLlmRun[];
  /** The step execution the timeline selected (`stepKey`): its group is marked. */
  selectedKey?: string | null;
};

/** Every LLM call the agent run made, under the step execution that made it. */
export function LlmAgentRunLlmRunsCard({ steps, llmRuns, selectedKey }: LlmAgentRunLlmRunsCardProps) {
  const { t } = useTranslation();
  const { formatCostUsd, formatDurationMs, formatLlmDate, formatTokens } = useLlmFormat();
  const groups = groupLlmRunsBySteps(steps, llmRuns);
  const totalCost = llmRuns.reduce((sum, run) => sum + (run.costUsd ?? 0), 0);

  return (
    <Card className="gap-4 px-6">
      <div className="flex flex-col gap-1">
        <CardTitle>{t('adminLlm.agentRun.llmRuns.title')}</CardTitle>
        <CardDescription>
          {t('adminLlm.agentRun.llmRuns.attempts', { count: llmRuns.length })}
          {llmRuns.length > 0 && ` · ${t('adminLlm.agentRun.llmRuns.totalCost', { cost: formatCostUsd(totalCost) })}`}
        </CardDescription>
      </div>
      {llmRuns.length === 0 ? (
        <p className="body text-muted-foreground">{t('adminLlm.agentRun.llmRuns.empty')}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('adminLlm.columns.date')}</TableHead>
              <TableHead>{t('adminLlm.columns.intent')}</TableHead>
              <TableHead>{t('adminLlm.columns.profileModel')}</TableHead>
              <TableHead>{t('adminLlm.columns.status')}</TableHead>
              <TableHead>{t('adminLlm.columns.duration')}</TableHead>
              <TableHead>{t('adminLlm.columns.tokensInOut')}</TableHead>
              <TableHead>{t('adminLlm.columns.cost')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {groups.map((group) => (
              <Fragment key={group.key}>
                <TableRow
                  id={group.step ? stepLlmRunsAnchorId(group.key) : undefined}
                  className={cn(
                    'scroll-mt-24 bg-muted/40 hover:bg-muted/40',
                    selectedKey === group.key && 'bg-primary/10 shadow-[inset_3px_0_0_var(--color-primary)] hover:bg-primary/10',
                  )}
                >
                  <TableCell colSpan={COLUMN_COUNT} className="label">
                    {group.step ? (
                      <>
                        <span className="font-mono">{group.step}</span>
                        {group.execution != null && (
                          <span className="ml-2 body-sm text-muted-foreground">
                            {t('adminLlm.agentRun.llmRuns.execution', { execution: group.execution })}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-muted-foreground">{t('adminLlm.agentRun.llmRuns.outsideStep')}</span>
                    )}
                  </TableCell>
                </TableRow>
                {group.runs.map((run) => (
                  <TableRow key={run.id}>
                    <TableCell className="whitespace-nowrap">
                      <Link to={`/llm/runs/${run.id}`} className="underline underline-offset-2">
                        {formatLlmDate(run.createdAt) ?? run.id}
                      </Link>
                    </TableCell>
                    <TableCell className="font-mono body-sm">
                      {run.intent ?? '-'}
                      {run.attempt != null && run.attempt > 0 && (
                        <span className="ml-1 text-muted-foreground">
                          {t('adminLlm.agentRun.llmRuns.fallback', { attempt: run.attempt })}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span>{run.profile ?? '-'}</span>
                        <span className="max-w-56 truncate body-sm text-muted-foreground">{run.model ?? ''}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <LlmRunStatusBadge status={run.status} />
                    </TableCell>
                    <TableCell className="tabular-nums">{formatDurationMs(run.durationMs) ?? '-'}</TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {formatTokens(run.inputTokens)} / {formatTokens(run.outputTokens)}
                    </TableCell>
                    <TableCell className="tabular-nums">{formatCostUsd(run.costUsd) ?? '-'}</TableCell>
                  </TableRow>
                ))}
              </Fragment>
            ))}
          </TableBody>
        </Table>
      )}
    </Card>
  );
}
