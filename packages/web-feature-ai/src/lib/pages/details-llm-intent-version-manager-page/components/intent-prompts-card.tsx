import { useMemo } from 'react';
import { useTranslation } from '@skeleton/core-translations';
import {
  Badge,
  Card,
  CardDescription,
  CardTitle,
  CopyButton,
  Tabs,
  TabsList,
  TabsTrigger,
} from '@skeleton/web-components';
import { diffLines, diffStats, TextDiffView, useLlmFormat } from '../../shared';
import { IntentPrompt } from '../intent-version-diff';

export type PromptsMode = 'text' | 'changes';

export const PROMPTS_CARD_ID = 'prompts';

function PromptStatusBadge({ prompt }: { prompt: IntentPrompt }) {
  const { t } = useTranslation();
  const stats = useMemo(
    () => (prompt.status === 'changed' ? diffStats(diffLines(prompt.previousText ?? '', prompt.text ?? '')) : null),
    [prompt],
  );
  switch (prompt.status) {
    case 'changed':
      return (
        <Badge variant="warning">
          {t('adminLlm.prompts.status.changed', { added: stats?.added ?? 0, removed: stats?.removed ?? 0 })}
        </Badge>
      );
    case 'added':
      return <Badge variant="success">{t('adminLlm.prompts.status.added')}</Badge>;
    case 'removed':
      return <Badge variant="destructive">{t('adminLlm.prompts.status.removed')}</Badge>;
    case 'unchanged':
      return <Badge variant="outline">{t('adminLlm.prompts.status.unchanged')}</Badge>;
    default:
      return null;
  }
}

function PromptText({ text }: { text: string }) {
  return (
    <pre className="max-h-[640px] overflow-auto whitespace-pre-wrap break-words bg-muted/40 px-3 py-2 font-mono body-sm text-foreground">
      {text || '—'}
    </pre>
  );
}

function PromptBlock({ prompt, mode, previousLabel }: { prompt: IntentPrompt; mode: PromptsMode; previousLabel: string }) {
  const { t, tNode } = useTranslation();
  const { intentPromptKindLabels } = useLlmFormat();
  const lines = useMemo(
    () => (mode === 'changes' && prompt.status && prompt.status !== 'unchanged'
      ? diffLines(prompt.previousText ?? '', prompt.text ?? '')
      : null),
    [mode, prompt],
  );

  return (
    <section className="overflow-hidden rounded-lg border border-border-subtle" aria-label={`${intentPromptKindLabels[prompt.kind]} ${prompt.id}`}>
      <div className="flex items-center gap-2 border-b border-border-subtle px-3 py-1.5">
        <span className="shrink-0 body-sm text-muted-foreground">{intentPromptKindLabels[prompt.kind]}</span>
        <span className="min-w-0 flex-1 truncate">
          <span className="font-mono label text-foreground">{prompt.id}</span>
          {prompt.replaces && (
            <span className="body-sm text-muted-foreground">
              {' '}
              {tNode('adminLlm.prompts.replaces', {
                profile: prompt.replaces.profile,
                template: <span className="font-mono">{prompt.replaces.template}</span>,
              })}
            </span>
          )}
        </span>
        <PromptStatusBadge prompt={prompt} />
        {prompt.text && <CopyButton value={prompt.text} className="size-7" />}
      </div>
      {lines ? (
        <TextDiffView lines={lines} />
      ) : prompt.text !== null ? (
        <PromptText text={prompt.text} />
      ) : (
        <p className="px-3 py-2 body-sm text-muted-foreground">
          {t('adminLlm.prompts.notInVersion', { version: previousLabel })}
        </p>
      )}
    </section>
  );
}

type IntentPromptsCardProps = {
  prompts: IntentPrompt[];
  mode: PromptsMode;
  onModeChange: (mode: PromptsMode) => void;
  /** `v3`: the version compared with; absent when there is none (yet). */
  previousLabel?: string;
};

/**
 * The version's prompts, always shown in full; next to the previous version, a "Changes" mode shows
 * each one as a diff instead (a prompt that did not change keeps its text).
 */
export function IntentPromptsCard({ prompts, mode, onModeChange, previousLabel }: IntentPromptsCardProps) {
  const { t } = useTranslation();
  const changed = prompts.filter((prompt) => prompt.status && prompt.status !== 'unchanged').length;
  const effectiveMode = previousLabel ? mode : 'text';

  return (
    <Card id={PROMPTS_CARD_ID} className="scroll-mt-20 gap-4 px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <CardTitle>{t('adminLlm.prompts.title')}</CardTitle>
          <CardDescription>
            {t('adminLlm.prompts.description')}
            {previousLabel && ` ${t('adminLlm.prompts.differ', { count: changed, version: previousLabel })}`}
          </CardDescription>
        </div>
        {previousLabel && (
          <Tabs value={effectiveMode} onValueChange={(value) => onModeChange(value as PromptsMode)}>
            <TabsList>
              <TabsTrigger value="text">{t('adminLlm.prompts.tabs.text')}</TabsTrigger>
              <TabsTrigger value="changes">{t('adminLlm.changes.since', { version: previousLabel })}</TabsTrigger>
            </TabsList>
          </Tabs>
        )}
      </div>
      {prompts.length === 0 ? (
        <p className="body text-muted-foreground">{t('adminLlm.prompts.empty')}</p>
      ) : (
        <div className="flex flex-col gap-3">
          {prompts.map((prompt) => (
            <PromptBlock
              key={`${prompt.kind}:${prompt.replaces ? `${prompt.replaces.profile}:${prompt.replaces.template}` : prompt.id}`}
              prompt={prompt}
              mode={effectiveMode}
              previousLabel={previousLabel ?? t('adminLlm.prompts.previousVersion')}
            />
          ))}
        </div>
      )}
    </Card>
  );
}
