import { Fragment, useState } from 'react';
import { ChevronRightIcon, CloudDownload } from 'lucide-react';
import { toast } from 'sonner';
import { useDownloadLlmAgentRunStepInput } from '@skeleton/core-api';
import { ReadLlmAgentRunStep, ReadLlmRun } from '@skeleton/core-api-models';
import { useTranslation } from '@skeleton/core-translations';
import { cn } from '@skeleton/core-utils';
import {
  Badge,
  Button,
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
import { downloadBlob, JsonBlock, LlmStepStatusBadge, useLlmFormat } from '../../shared';
import { stepKey } from '../agent-run-steps';
import { stepAnchorId } from './llm-agent-run-selection-panel';

const COLUMN_COUNT = 8;

type LlmAgentRunStepsCardProps = {
  runId: string;
  steps: ReadLlmAgentRunStep[];
  llmRuns: ReadLlmRun[];
  /** The step execution the timeline selected (`stepKey`): its row is marked. */
  selectedKey?: string | null;
};

/** The steps in the order they ran; a row unfolds the step's output and offers its input. */
export function LlmAgentRunStepsCard({ runId, steps, llmRuns, selectedKey }: LlmAgentRunStepsCardProps) {
  const { t } = useTranslation();
  const { formatDurationMs, formatLlmBytes, formatLlmDate } = useLlmFormat();
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const { mutateAsync: downloadInput } = useDownloadLlmAgentRunStepInput();

  // The input is the agent's whole state (binary values included): downloaded, never shown inline.
  const handleDownloadInput = (step: ReadLlmAgentRunStep) => {
    if (!step.id) return;
    const stepId = step.id;
    toast.promise(
      downloadInput({ runId, stepId }).then((blob) => downloadBlob(blob, `agent-step-input-${step.step ?? 'step'}-${step.execution ?? 1}.json`)),
      {
        loading: t('adminLlm.steps.download.loading'),
        success: t('adminLlm.steps.download.success'),
        error: (failure) =>
          t('adminLlm.steps.download.error', {
            message: failure?.error ?? failure?.message ?? t('adminLlm.common.unknownError'),
          }),
      },
    );
  };

  const runsPerStep = llmRuns.reduce<Map<string, number>>((counts, run) => {
    const key = stepKey(run.agentStep, run.agentStepExecution);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    return counts;
  }, new Map());

  const toggle = (key: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <Card className="gap-4 px-6">
      <div className="flex flex-col gap-1">
        <CardTitle>{t('adminLlm.steps.title')}</CardTitle>
        <CardDescription>{t('adminLlm.steps.description')}</CardDescription>
      </div>
      {steps.length === 0 ? (
        <p className="body text-muted-foreground">{t('adminLlm.steps.empty')}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-8" />
              <TableHead>{t('adminLlm.steps.columns.step')}</TableHead>
              <TableHead>{t('adminLlm.steps.columns.execution')}</TableHead>
              <TableHead>{t('adminLlm.columns.status')}</TableHead>
              <TableHead>{t('adminLlm.columns.duration')}</TableHead>
              <TableHead>{t('adminLlm.columns.ended')}</TableHead>
              <TableHead>{t('adminLlm.steps.columns.intentsUsed')}</TableHead>
              <TableHead>{t('adminLlm.steps.columns.llmRuns')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {steps.map((step, index) => {
              const key = stepKey(step.step, step.execution);
              const rowKey = step.id ?? `${key}-${index}`;
              const isExpanded = expanded.has(rowKey);
              return (
                <Fragment key={rowKey}>
                  <TableRow
                    id={stepAnchorId(key)}
                    data-state={selectedKey === key ? 'selected' : undefined}
                    className={cn('scroll-mt-24', selectedKey === key && 'shadow-[inset_3px_0_0_var(--color-primary)]')}
                  >
                    <TableCell className="align-top">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        aria-expanded={isExpanded}
                        aria-label={t(isExpanded ? 'adminLlm.common.fold' : 'adminLlm.common.unfold', { name: step.step ?? '' })}
                        onClick={() => toggle(rowKey)}
                      >
                        <ChevronRightIcon className={cn('size-4 transition-transform', isExpanded && 'rotate-90')} />
                      </Button>
                    </TableCell>
                    <TableCell className="align-top font-mono body-sm">{step.step ?? '-'}</TableCell>
                    <TableCell className="align-top">{step.execution ?? '-'}</TableCell>
                    <TableCell className="align-top">
                      <LlmStepStatusBadge status={step.status} />
                    </TableCell>
                    <TableCell className="align-top tabular-nums">{formatDurationMs(step.durationMs) ?? '-'}</TableCell>
                    <TableCell className="align-top whitespace-nowrap">{formatLlmDate(step.endedAt) ?? '-'}</TableCell>
                    <TableCell className="align-top whitespace-normal">
                      <div className="flex flex-wrap gap-1">
                        {(step.usedIntents ?? []).length === 0 ? (
                          <span className="text-muted-foreground">-</span>
                        ) : (
                          (step.usedIntents ?? []).map((intent) => (
                            <Badge key={intent} variant="outline" className="font-mono">
                              {intent}
                            </Badge>
                          ))
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="align-top">{runsPerStep.get(key) ?? 0}</TableCell>
                  </TableRow>
                  {step.error && (
                    <TableRow className="hover:bg-transparent">
                      <TableCell />
                      <TableCell colSpan={COLUMN_COUNT - 1} className="whitespace-pre-wrap break-words font-mono body-sm text-rose-600">
                        {step.error}
                      </TableCell>
                    </TableRow>
                  )}
                  {isExpanded && (
                    <TableRow className="hover:bg-transparent">
                      <TableCell />
                      <TableCell colSpan={COLUMN_COUNT - 1} className="whitespace-normal">
                        <div className="flex flex-col gap-2 py-2">
                          <div className="flex flex-wrap items-center gap-2 body-sm">
                            <span className="text-muted-foreground">{t('adminLlm.steps.input')}</span>
                            {step.inputKept && step.id ? (
                              <Button variant="outline" size="sm" onClick={() => handleDownloadInput(step)}>
                                <CloudDownload className="size-4" />
                                {step.inputBytes != null
                                  ? t('adminLlm.steps.downloadInputWithSize', { size: formatLlmBytes(step.inputBytes) })
                                  : t('adminLlm.steps.downloadInput')}
                              </Button>
                            ) : (
                              <span className="text-muted-foreground">
                                {step.inputBytes != null
                                  ? t('adminLlm.steps.inputNotKept', { size: formatLlmBytes(step.inputBytes) })
                                  : t('adminLlm.steps.inputNotRecorded')}
                              </span>
                            )}
                          </div>
                          <JsonBlock
                            title={t('adminLlm.selection.output')}
                            value={step.output}
                            defaultOpen
                            emptyLabel={t('adminLlm.selection.noOutput')}
                          />
                          {(step.usedPromptIds ?? []).length > 0 && (
                            <div className="flex flex-wrap items-center gap-1 body-sm">
                              <span className="text-muted-foreground">{t('adminLlm.steps.prompts')}</span>
                              {(step.usedPromptIds ?? []).map((id) => (
                                <Badge key={id} variant="outline" className="font-mono">
                                  {id}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
      )}
    </Card>
  );
}
