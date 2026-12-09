import { Fragment, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRightIcon, SearchIcon, TriangleAlertIcon } from 'lucide-react';
import { ReadLlmConfigIntent, ReadLlmProfileRef } from '@skeleton/core-api-models';
import { useTranslation } from '@skeleton/core-translations';
import { cn } from '@skeleton/core-utils';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardTitle,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@skeleton/web-components';
import { useLlmFormat } from '../../shared';
import { LlmIntentDetails } from './llm-intent-details';

/**
 * The version that runs, and a warning when a higher-numbered one exists: a reverted change makes
 * its earlier definition (and number) current again.
 */
function CurrentVersion({ intent }: { intent: ReadLlmConfigIntent }) {
  const { t } = useTranslation();
  if (!intent.currentVersionId) {
    return <span className="text-muted-foreground">-</span>;
  }
  const behind =
    intent.latestVersionId &&
    intent.latestVersion != null &&
    intent.currentVersion != null &&
    intent.latestVersion > intent.currentVersion;
  return (
    <span className="flex flex-col">
      <Link to={`/llm/intents/${intent.currentVersionId}`} className="underline underline-offset-2">
        v{intent.currentVersion ?? '?'}
      </Link>
      {behind && (
        <Link
          to={`/llm/intents/${intent.latestVersionId}`}
          title={t('adminLlm.config.intents.notLatestHint', {
            latest: intent.latestVersion,
            current: intent.currentVersion ?? '?',
          })}
          className="inline-flex items-center gap-1 whitespace-nowrap body-sm text-amber-600 underline underline-offset-2 dark:text-amber-400"
        >
          <TriangleAlertIcon className="size-3.5" aria-hidden />
          {t('adminLlm.config.intents.notLatest', { latest: intent.latestVersion })}
        </Link>
      )}
    </span>
  );
}

function ProfileRef({ reference }: { reference: ReadLlmProfileRef }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className="font-mono body-sm text-foreground">{reference.profile ?? '-'}</span>
      {reference.effort && (
        <Badge variant="outline" className="body-sm-dense">
          {reference.effort}
        </Badge>
      )}
      <ReplacedPrompts reference={reference} />
    </span>
  );
}

/** A profile that sends its own templates instead of some of the intent's: how many, which ones on hover. */
function ReplacedPrompts({ reference }: { reference: ReadLlmProfileRef }) {
  const { t } = useTranslation();
  const replaced = Object.entries(reference.promptReplacements ?? {});
  if (replaced.length === 0) return null;
  return (
    <Badge
      variant="important"
      className="body-sm-dense"
      title={replaced.map(([template, by]) => `${template} → ${by.template ?? '?'}`).join('\n')}
    >
      {t('adminLlm.config.intents.ownPrompts', { count: replaced.length })}
    </Badge>
  );
}

const COLUMN_COUNT = 7;

/** Every declared intent with its profile chain; a row unfolds its inputs, schema and prompts. */
export function LlmIntentsCard({ intents }: { intents: ReadLlmConfigIntent[] }) {
  const { t } = useTranslation();
  const { modalityLabel } = useLlmFormat();
  const [term, setTerm] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

  const visible = useMemo(() => {
    const needle = term.trim().toLowerCase();
    return needle ? intents.filter((intent) => intent.name?.toLowerCase().includes(needle)) : intents;
  }, [intents, term]);

  const toggle = (name: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });

  return (
    <Card className="gap-4 px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <CardTitle>{t('adminLlm.config.intents.title')}</CardTitle>
          <CardDescription>{t('adminLlm.config.intents.description')}</CardDescription>
        </div>
        <InputGroup className="w-[260px]">
          <InputGroupAddon align="inline-start">
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            placeholder={t('adminLlm.config.intents.filter')}
            value={term}
            onChange={(event) => setTerm(event.target.value)}
          />
        </InputGroup>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-8" />
            <TableHead>{t('adminLlm.config.intents.columns.name')}</TableHead>
            <TableHead>{t('adminLlm.columns.modality')}</TableHead>
            <TableHead>{t('adminLlm.config.intents.columns.baseline')}</TableHead>
            <TableHead>{t('adminLlm.config.intents.columns.fallbacks')}</TableHead>
            <TableHead>{t('adminLlm.columns.output')}</TableHead>
            <TableHead>{t('adminLlm.columns.version')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visible.length === 0 && (
            <TableRow>
              <TableCell colSpan={COLUMN_COUNT} className="h-16 text-center text-muted-foreground">
                {t('adminLlm.config.intents.empty')}
              </TableCell>
            </TableRow>
          )}
          {visible.map((intent) => {
            const name = intent.name ?? '';
            const isExpanded = expanded.has(name);
            const fallbacks = intent.executionProfiles ?? [];
            return (
              <Fragment key={name}>
                <TableRow>
                  <TableCell className="align-top">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      aria-expanded={isExpanded}
                      aria-label={t(isExpanded ? 'adminLlm.common.fold' : 'adminLlm.common.unfold', { name })}
                      onClick={() => toggle(name)}
                    >
                      <ChevronRightIcon className={cn('size-4 transition-transform', isExpanded && 'rotate-90')} />
                    </Button>
                  </TableCell>
                  <TableCell className="align-top">
                    <div className="flex flex-col">
                      <span className="font-mono body-sm text-foreground">{name}</span>
                      <Link
                        to={`/llm/runs?intent=${encodeURIComponent(name)}`}
                        className="body-sm text-muted-foreground underline underline-offset-2"
                      >
                        {t('adminLlm.config.intents.runs')}
                      </Link>
                    </div>
                  </TableCell>
                  <TableCell className="align-top">{modalityLabel(intent.modality) ?? '-'}</TableCell>
                  <TableCell className="align-top">
                    <div className="flex items-center gap-1.5">
                      {intent.baseline ? <ProfileRef reference={intent.baseline} /> : '-'}
                      {/* Only after an intent was cleared in the local Studio: a running backend refuses to start otherwise. */}
                      {!intent.configured && <Badge variant="warning">{t('adminLlm.config.intents.defaultProfile')}</Badge>}
                    </div>
                  </TableCell>
                  <TableCell className="align-top">
                    {fallbacks.length === 0 ? (
                      <span className="text-muted-foreground">{t('common.none')}</span>
                    ) : (
                      <ol className="flex flex-col gap-0.5">
                        {fallbacks.map((fallback, index) => (
                          <li key={`${fallback.profile}-${index}`} className="flex items-center gap-1.5">
                            <span className="body-sm text-muted-foreground">{index + 1}.</span>
                            <ProfileRef reference={fallback} />
                          </li>
                        ))}
                      </ol>
                    )}
                  </TableCell>
                  <TableCell className="align-top">
                    {intent.structuredOutput ? (
                      <Badge variant="secondary">{t('adminLlm.common.structured')}</Badge>
                    ) : (
                      <Badge variant="outline">{t('adminLlm.common.rawText')}</Badge>
                    )}
                  </TableCell>
                  <TableCell className="align-top">
                    <div className="flex flex-col">
                      <CurrentVersion intent={intent} />
                      <Link
                        to={`/llm/intents?name=${encodeURIComponent(name)}`}
                        className="body-sm text-muted-foreground underline underline-offset-2"
                      >
                        {t('adminLlm.config.intents.history')}
                      </Link>
                    </div>
                  </TableCell>
                </TableRow>
                {isExpanded && (
                  <TableRow className="hover:bg-transparent">
                    <TableCell />
                    <TableCell colSpan={COLUMN_COUNT - 1} className="whitespace-normal">
                      <LlmIntentDetails intent={intent} />
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
    </Card>
  );
}
