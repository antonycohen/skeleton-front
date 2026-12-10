import type { AdminSearchKind, ReadAdminSearchHit } from '@skeleton/core-api-models';

/** Where a search hit opens in the back office. */
export function pathOfHit(hit: ReadAdminSearchHit): string {
  const id = encodeURIComponent(hit.id);
  switch (hit.kind) {
    case 'workspace':
      return `/workspaces/${id}`;
    case 'user':
      return `/users/${id}`;
    case 'job':
      // A job has no screen of its own: its LLM runs
      return `/llm/runs?job=${id}`;
    case 'llm_run':
      return `/llm/runs/${id}`;
    case 'agent_run':
      return `/llm/agent-runs/${id}`;
  }
}

/** The palette's sections (translation keys), in the sidebar's words, in the order they show. */
export const SECTION_LABEL_KEYS: Record<AdminSearchKind, string> = {
  workspace: 'commandPalette.section.workspaces',
  user: 'commandPalette.section.users',
  job: 'commandPalette.section.jobs',
  llm_run: 'commandPalette.section.llmRuns',
  agent_run: 'commandPalette.section.agentRuns',
};

/** One hit's kind, in the singular (translation keys), for an id match ("LLM run"). */
export const KIND_LABEL_KEYS: Record<AdminSearchKind, string> = {
  workspace: 'commandPalette.kind.workspace',
  user: 'commandPalette.kind.user',
  job: 'commandPalette.kind.job',
  llm_run: 'commandPalette.kind.llmRun',
  agent_run: 'commandPalette.kind.agentRun',
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Whether the text is an id (what a developer pastes from a log or a message). */
export function isUuid(text: string): boolean {
  return UUID.test(text.trim());
}

/** The hits grouped by kind, in the order of {@link SECTION_LABEL_KEYS}. */
export function groupHits(hits: ReadAdminSearchHit[]): Array<{ kind: AdminSearchKind; hits: ReadAdminSearchHit[] }> {
  return (Object.keys(SECTION_LABEL_KEYS) as AdminSearchKind[])
    .map((kind) => ({ kind, hits: hits.filter((hit) => hit.kind === kind) }))
    .filter((group) => group.hits.length > 0);
}
