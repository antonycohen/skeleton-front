import { Link } from 'react-router-dom';
import { ReadLlmRunAttempt } from '@skeleton/core-api-models';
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

type LlmRunAttemptsCardProps = {
  runId: string;
  attempts: ReadLlmRunAttempt[];
};

/** The call's attempts in order: a failed profile, then the fallback that answered (or not). */
export function LlmRunAttemptsCard({ runId, attempts }: LlmRunAttemptsCardProps) {
  const { t } = useTranslation();
  const { formatDurationMs } = useLlmFormat();
  return (
    <Card className="gap-4 px-6">
      <div className="flex flex-col gap-1">
        <CardTitle>{t('adminLlm.run.attempts.title')}</CardTitle>
        <CardDescription>{t('adminLlm.run.attempts.description')}</CardDescription>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('adminLlm.run.attempts.attempt')}</TableHead>
            <TableHead>{t('adminLlm.run.summary.profile')}</TableHead>
            <TableHead>{t('adminLlm.columns.status')}</TableHead>
            <TableHead>{t('adminLlm.columns.duration')}</TableHead>
            <TableHead>{t('adminLlm.common.error')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {attempts.map((attempt) => {
            const isCurrent = attempt.id === runId;
            return (
              <TableRow key={attempt.id ?? attempt.attempt} className={cn(isCurrent && 'bg-muted/50')}>
                <TableCell>
                  {isCurrent ? (
                    <span className="label">{t('adminLlm.run.attempts.thisRun', { attempt: attempt.attempt ?? '-' })}</span>
                  ) : (
                    <Link to={`/llm/runs/${attempt.id}`} className="underline underline-offset-2">
                      #{attempt.attempt}
                    </Link>
                  )}
                </TableCell>
                <TableCell>{attempt.profile ?? '-'}</TableCell>
                <TableCell>
                  <LlmRunStatusBadge status={attempt.status} />
                </TableCell>
                <TableCell>{formatDurationMs(attempt.durationMs) ?? '-'}</TableCell>
                <TableCell className="max-w-md truncate text-rose-600">{attempt.error ?? ''}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Card>
  );
}
