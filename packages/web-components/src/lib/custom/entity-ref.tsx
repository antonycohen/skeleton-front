import * as React from 'react';
import { Link } from 'react-router-dom';
import { CheckIcon, CopyIcon } from 'lucide-react';
import { BO_EMPTY, cn, shortId } from '@skeleton/core-utils';
import { useTranslation } from '@skeleton/core-translations';
import { useCopyText } from './copy-text';

/** What an id names, in the back office. */
export type EntityKind = 'workspace' | 'user' | 'llmRun' | 'agentRun' | 'job';

/** The back office's detail page of each kind; null where it has none (a job). */
const PATHS: Record<EntityKind, ((id: string) => string) | null> = {
  workspace: (id) => `/workspaces/${encodeURIComponent(id)}`,
  user: (id) => `/users/${encodeURIComponent(id)}`,
  llmRun: (id) => `/llm/runs/${encodeURIComponent(id)}`,
  agentRun: (id) => `/llm/agent-runs/${encodeURIComponent(id)}`,
  job: null,
};

/** Translation keys of each kind's name. */
const LABEL_KEYS: Record<EntityKind, string> = {
  workspace: 'components.entityRef.kind.workspace',
  user: 'components.entityRef.kind.user',
  llmRun: 'components.entityRef.kind.llmRun',
  agentRun: 'components.entityRef.kind.agentRun',
  job: 'components.entityRef.kind.job',
};

export function entityPath(kind: EntityKind, id: string): string | null {
  return PATHS[kind]?.(id) ?? null;
}

function CopyId({ id, label }: { id: string; label: string }) {
  const { t } = useTranslation();
  const copy = useCopyText();
  const [copied, setCopied] = React.useState(false);
  return (
    <button
      type="button"
      className="inline-flex size-5 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
      aria-label={t('components.entityRef.copyId', { kind: label })}
      title={t('components.entityRef.copyFullId')}
      onClick={async (event) => {
        // In a clickable row, copying is not opening.
        event.stopPropagation();
        if (!(await copy(id, t('components.entityRef.copied', { kind: label })))) return;
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? <CheckIcon className="size-3.5" /> : <CopyIcon className="size-3.5" />}
    </button>
  );
}

/**
 * A reference to a back-office record: its name, linking to its page; without a name (not read, or
 * gone), its short id, still linking, with a button copying the full id. "—" without an id.
 */
export function EntityRef({
  kind,
  id,
  name,
  className,
}: {
  kind: EntityKind;
  id: string | null | undefined;
  /** What to show instead of the id: the record's name, when it is known. */
  name?: string | null;
  className?: string;
}) {
  const { t } = useTranslation();
  if (!id) return <span className={cn('text-muted-foreground', className)}>{BO_EMPTY}</span>;
  const label = t(LABEL_KEYS[kind]);
  const path = entityPath(kind, id);
  const text = name?.trim() ? (
    <span className="truncate">{name}</span>
  ) : (
    <span className="font-mono">{shortId(id)}</span>
  );

  return (
    <span className={cn('inline-flex min-w-0 max-w-full items-center gap-1', className)} title={`${label} ${id}`}>
      {path ? (
        <Link
          to={path}
          className="min-w-0 truncate underline underline-offset-2"
          onClick={(event) => event.stopPropagation()}
        >
          {text}
        </Link>
      ) : (
        text
      )}
      {!name?.trim() && <CopyId id={id} label={label} />}
    </span>
  );
}
