import { ReadLlmConfigIntent } from '@skeleton/core-api-models';
import { useTranslation } from '@skeleton/core-translations';
import { Badge } from '@skeleton/web-components';
import { ContentBlock, JsonBlock, useLlmFormat } from '../../shared';

function PromptGroup({ title, prompts }: { title: string; prompts: Record<string, string> | null | undefined }) {
  const { t } = useTranslation();
  const { formatNumber } = useLlmFormat();
  const entries = Object.entries(prompts ?? {});
  if (entries.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <span className="label text-foreground">{title}</span>
      {entries.map(([id, text]) => (
        <ContentBlock
          key={id}
          title={<span className="font-mono">{id}</span>}
          meta={<span>{t('adminLlm.common.chars', { count: text.length, formatted: formatNumber(text.length) })}</span>}
          content={text}
        />
      ))}
    </div>
  );
}

/** The templates the profiles of the chain send instead of the intent's, profile by profile. */
function ReplacementGroup({ intent }: { intent: ReadLlmConfigIntent }) {
  const { t, tNode } = useTranslation();
  const { profileLabel } = useLlmFormat();
  const chain = [intent.baseline, ...(intent.executionProfiles ?? [])];
  const replacements = chain.flatMap((reference, priority) =>
    Object.entries(reference?.promptReplacements ?? {}).map(([template, by]) => ({
      key: `${priority}:${template}`,
      label: profileLabel(priority),
      profile: reference?.profile,
      template,
      by,
    })),
  );
  if (replacements.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <span className="label text-foreground">{t('adminLlm.config.intent.replacements')}</span>
      {replacements.map(({ key, label, profile, template, by }) => (
        <ContentBlock
          key={key}
          title={
            <span>
              {label} <span className="font-mono">{profile}</span>: <span className="font-mono">{by.template}</span>
            </span>
          }
          meta={
            <span>
              {tNode('adminLlm.config.intent.insteadOf', { template: <span className="font-mono">{template}</span> })}
            </span>
          }
          content={by.text ?? ''}
        />
      ))}
    </div>
  );
}

/** What an intent asks: its inputs, the schema of its answer, and its prompts as configured. */
export function LlmIntentDetails({ intent }: { intent: ReadLlmConfigIntent }) {
  const { t } = useTranslation();
  const inputs = intent.inputs ?? [];
  return (
    <div className="flex flex-col gap-4 py-2">
      {intent.description && <p className="body text-muted-foreground">{intent.description}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <span className="label text-foreground">{t('adminLlm.agentRun.inputs')}</span>
        {inputs.length === 0 ? (
          <span className="body-sm text-muted-foreground">{t('common.none')}</span>
        ) : (
          inputs.map((input) => (
            <Badge key={input} variant="outline" className="font-mono">
              {input}
            </Badge>
          ))
        )}
      </div>
      {intent.structuredOutput ? (
        <JsonBlock
          title={`${t('adminLlm.common.outputSchema')}${intent.outputType ? ` · ${intent.outputType}` : ''}`}
          value={intent.outputSchema}
        />
      ) : (
        <p className="body-sm text-muted-foreground">{t('adminLlm.config.intent.rawText')}</p>
      )}
      <PromptGroup title={t('adminLlm.intent.systemPrompts')} prompts={intent.systemPrompts} />
      <PromptGroup title={t('adminLlm.intent.userPrompts')} prompts={intent.userPrompts} />
      <PromptGroup title={t('adminLlm.config.intent.codePrompts')} prompts={intent.codePrompts} />
      <ReplacementGroup intent={intent} />
    </div>
  );
}
