import { Link } from 'react-router-dom';
import { ReadLlmIntentVersion } from '@skeleton/core-api-models';
import { useTranslation } from '@skeleton/core-translations';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardTitle,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@skeleton/web-components';
import { useLlmFormat } from '../../shared';
import {
  DefinitionChange,
  definitionChanges,
  formatChangePath,
  IntentPrompt,
  wholeProfileChange,
} from '../intent-version-diff';

const MAX_VALUE_LENGTH = 240;

function ChangeValue({ value, present, tone }: { value: unknown; present: boolean; tone: 'before' | 'after' }) {
  const { t } = useTranslation();
  if (!present) return <span className="italic text-muted-foreground">{t('adminLlm.changes.notSet')}</span>;
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  const shown = text.length > MAX_VALUE_LENGTH ? `${text.slice(0, MAX_VALUE_LENGTH)}…` : text;
  return (
    <span
      title={text.length > MAX_VALUE_LENGTH ? text : undefined}
      className={
        tone === 'before'
          ? 'break-all rounded-sm bg-rose-50 px-1 font-mono body-sm text-rose-950 dark:bg-rose-950/40 dark:text-rose-100'
          : 'break-all rounded-sm bg-emerald-50 px-1 font-mono body-sm text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-100'
      }
    >
      {shown}
    </span>
  );
}

/** A profile of the chain that came or went: one line, not one row per setting. */
function WholeProfileRow({ label, added, entry }: NonNullable<ReturnType<typeof wholeProfileChange>>) {
  const { t } = useTranslation();
  const { profile, effort } = entry;
  return (
    <TableRow>
      <TableCell className="max-w-64 align-top font-mono body-sm">profiles › {label}</TableCell>
      <TableCell colSpan={2} className="whitespace-normal align-top">
        <span className={added ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}>
          {added ? t('adminLlm.changes.profileAdded', { label }) : t('adminLlm.changes.profileRemoved', { label })}
        </span>
        {typeof profile === 'string' && (
          <span className="text-muted-foreground">
            {' · '}
            <span className="font-mono">{profile}</span>
            {typeof effort === 'string' ? `, ${t('adminLlm.changes.effort', { effort })}` : ''}
          </span>
        )}
      </TableCell>
    </TableRow>
  );
}

function ValueChangeRow({ change }: { change: DefinitionChange }) {
  const { profileLabel } = useLlmFormat();
  return (
    <TableRow>
      <TableCell className="max-w-64 align-top font-mono body-sm">{formatChangePath(change.path, profileLabel)}</TableCell>
      <TableCell className="max-w-80 whitespace-normal align-top">
        <ChangeValue value={change.before} present={'before' in change} tone="before" />
      </TableCell>
      <TableCell className="max-w-80 whitespace-normal align-top">
        <ChangeValue value={change.after} present={'after' in change} tone="after" />
      </TableCell>
    </TableRow>
  );
}

function ChangesTable({ changes }: { changes: DefinitionChange[] }) {
  const { t } = useTranslation();
  const { profileLabel } = useLlmFormat();
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t('adminLlm.changes.what')}</TableHead>
          <TableHead>{t('adminLlm.changes.before')}</TableHead>
          <TableHead>{t('adminLlm.changes.after')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {changes.map((change, index) => {
          const profile = wholeProfileChange(change, profileLabel);
          return profile ? <WholeProfileRow key={index} {...profile} /> : <ValueChangeRow key={index} change={change} />;
        })}
      </TableBody>
    </Table>
  );
}

type IntentChangesCardProps = {
  version: ReadLlmIntentVersion;
  /** `null`: this is the intent's first version. */
  previous: ReadLlmIntentVersion | null | undefined;
  isLoading: boolean;
  /** The prompts, compared with the previous version. */
  prompts: IntentPrompt[];
  onShowPromptChanges: () => void;
};

/** What this version changed from the one before it: prompts, then every other value of the definition. */
export function IntentChangesCard({ version, previous, isLoading, prompts, onShowPromptChanges }: IntentChangesCardProps) {
  const { t, tNode } = useTranslation();
  const { formatLlmDate, intentPromptKindLabels } = useLlmFormat();
  if (isLoading) {
    return <Skeleton className="h-32 w-full max-w-5xl" />;
  }
  if (!previous) {
    return (
      <Card className="gap-2 px-6">
        <CardTitle>{t('adminLlm.changes.title')}</CardTitle>
        <CardDescription>
          {previous === null ? t('adminLlm.changes.firstVersion') : t('adminLlm.changes.previousLoadError')}
        </CardDescription>
      </Card>
    );
  }

  const previousLabel = `v${previous.version ?? '?'}`;
  const changedPrompts = prompts.filter((prompt) => prompt.status && prompt.status !== 'unchanged');
  const changes = definitionChanges(previous.definition, version.definition);
  const promptStatusLabels: Record<string, string> = {
    added: t('adminLlm.changes.promptAdded'),
    removed: t('adminLlm.changes.promptRemoved'),
    changed: t('adminLlm.changes.promptChanged'),
  };

  return (
    <Card className="gap-4 px-6">
      <div className="flex flex-col gap-1">
        <CardTitle>{t('adminLlm.changes.since', { version: previousLabel })}</CardTitle>
        <CardDescription>
          {tNode('adminLlm.changes.comparedWith', {
            version: (
              <Link to={`/llm/intents/${encodeURIComponent(previous.id ?? '')}`} className="underline underline-offset-2">
                {previousLabel}
              </Link>
            ),
            created: previous.createdAt ? (formatLlmDate(previous.createdAt) ?? 'none') : 'none',
          })}
        </CardDescription>
      </div>

      {changedPrompts.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {changedPrompts.map((prompt) => (
            <Badge
              key={`${prompt.kind}:${prompt.replaces ? `${prompt.replaces.profile}:${prompt.replaces.template}` : prompt.id}`}
              variant="outline"
              className="gap-1"
            >
              <span className="text-muted-foreground">{intentPromptKindLabels[prompt.kind]}</span>
              <span className="font-mono">{prompt.id}</span>
              <span>{promptStatusLabels[prompt.status ?? '']}</span>
            </Badge>
          ))}
          <Button variant="outline" size="sm" onClick={onShowPromptChanges}>
            {t('adminLlm.changes.showPromptChanges')}
          </Button>
        </div>
      )}

      {changes.length > 0 ? (
        <ChangesTable changes={changes} />
      ) : (
        changedPrompts.length === 0 && (
          <p className="body text-muted-foreground">{t('adminLlm.changes.same')}</p>
        )
      )}
    </Card>
  );
}
