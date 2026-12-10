import { http, HttpResponse, type HttpHandler } from 'msw';
import { api, collection, json, problem, snakeKeys } from '../api';
import {
  llmAgentRunDetail,
  llmAgentRuns,
  llmConfig,
  llmIntentVersions,
  llmRunDetail,
  llmRuns,
} from '../../fixtures/llm';

const corsHeaders = () => ({
  'Access-Control-Allow-Origin': window.location.origin,
  'Access-Control-Allow-Credentials': 'true',
});

const param = (request: Request, name: string) => new URL(request.url).searchParams.get(name);

/** A list item without the heavy detail fields, as the list's `fields` would answer it. */
const listed = <T extends { payload?: unknown; attempts?: unknown; ratings?: unknown }>(item: T) => ({
  ...item,
  payload: null,
  attempts: null,
  ratings: null,
});

const TINY_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

/** The runs filtered like `GET /admin/llm/runs` does (the criteria a story exercises). */
const filterRuns = (request: Request) => {
  const intent = param(request, 'intent');
  const status = param(request, 'status');
  const organizationId = param(request, 'organization_id');
  const withoutOrganization = param(request, 'without_organization') === 'true';
  const learningAllowed = param(request, 'learning_allowed');
  const invocationId = param(request, 'invocation_id');
  const agentRunId = param(request, 'agent_run_id');
  return llmRuns.filter(
    (run) =>
      (!intent || run.intent === intent) &&
      (!status || run.status === status) &&
      (!organizationId || run.organizationId === organizationId) &&
      (!withoutOrganization || run.organizationId === null) &&
      (learningAllowed === null || String(run.learningAllowed) === learningAllowed) &&
      (!invocationId || run.invocationId === invocationId) &&
      (!agentRunId || run.agentRunId === agentRunId),
  );
};

/** Default handlers for the LLM observability domain (fixtures in ../../fixtures/llm.ts). */
export const llmHandlers: HttpHandler[] = [
  // Configuration
  http.get(api('/admin/llm/config/_export'), () =>
    new HttpResponse(JSON.stringify(snakeKeys(llmConfig), null, 2), {
      headers: { ...corsHeaders(), 'Content-Type': 'application/json' },
    }),
  ),
  http.get(api('/admin/llm/config'), () => json(llmConfig)),

  // Intent versions
  http.get(api('/admin/llm/intents'), ({ request }) => {
    const name = param(request, 'name');
    return collection(
      llmIntentVersions.filter((version) => !name || version.name === name),
      request,
    );
  }),
  http.get(api('/admin/llm/intents/:id'), ({ params }) => {
    const version = llmIntentVersions.find((v) => v.id === params['id']);
    return version ? json(version) : problem(404, 'Intent version not found');
  }),

  // Runs (the export before `:id`, which would match it)
  http.get(api('/admin/llm/runs/_summary'), ({ request }) => {
    const runs = filterRuns(request);
    return json({
      runs: runs.length,
      costUsd: runs.reduce((sum, run) => sum + (run.costUsd ?? 0), 0),
      inputTokens: runs.reduce((sum, run) => sum + (run.inputTokens ?? 0), 0),
      outputTokens: runs.reduce((sum, run) => sum + (run.outputTokens ?? 0), 0),
      unpricedRuns: runs.filter((run) => run.costUsd == null).length,
    });
  }),
  http.get(api('/admin/llm/runs/_export'), ({ request }) =>
    new HttpResponse(filterRuns(request).map((run) => JSON.stringify(snakeKeys(run))).join('\n') + '\n', {
      headers: { ...corsHeaders(), 'Content-Type': 'application/x-ndjson' },
    }),
  ),
  http.get(api('/admin/llm/runs'), ({ request }) => collection(filterRuns(request).map(listed), request)),
  // A 1×1 PNG stands for any image kept with a run.
  http.get(api('/admin/llm/runs/:id/files/:name'), () =>
    new HttpResponse(Uint8Array.from(atob(TINY_PNG), (c) => c.charCodeAt(0)), {
      headers: { ...corsHeaders(), 'Content-Type': 'image/png' },
    }),
  ),
  http.get(api('/admin/llm/agent-runs/:id/steps/:stepId/input'), ({ params }) =>
    json({ documentUrl: 'https://globex.com/annual-report.pdf', stepId: params['stepId'], pageImage: TINY_PNG }),
  ),
  http.get(api('/admin/llm/runs/:id/payload'), ({ params }) => {
    const run = llmRuns.find((r) => r.id === params['id']);
    return run?.payload ? json(run.payload) : problem(404, 'LLM run has no payload kept');
  }),
  http.get(api('/admin/llm/runs/:id'), ({ params }) => {
    const run = llmRuns.find((r) => r.id === params['id']);
    return run ? json(run) : problem(404, 'LLM run not found');
  }),
  http.put(api('/admin/llm/runs/:id/operator-rating'), async ({ params, request }) => {
    const body = (await request.json()) as { rating?: string; comment?: string };
    if (!body.rating) return problem(422, 'rating is required (up or down)');
    return json({
      id: llmRunDetail.ratings?.[1]?.id,
      runId: params['id'],
      raterType: 'operator',
      raterId: null,
      rating: body.rating,
      comment: body.comment ?? null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }),
  http.delete(api('/admin/llm/runs/:id/operator-rating'), () => new HttpResponse(null, { status: 204, headers: corsHeaders() })),

  // Agent runs
  http.get(api('/admin/llm/agent-runs'), ({ request }) => {
    const status = param(request, 'status');
    const agent = param(request, 'agent');
    const organizationId = param(request, 'organization_id');
    return collection(
      llmAgentRuns
        .filter(
          (run) =>
            (!status || run.status === status) &&
            (!agent || run.agent === agent) &&
            (!organizationId || run.organizationId === organizationId),
        )
        .map((run) => ({ ...run, steps: null, llmRuns: null, inputs: null, finalState: null })),
      request,
    );
  }),
  http.get(api('/admin/llm/agent-runs/:id'), ({ params }) => {
    const run = llmAgentRuns.find((r) => r.id === params['id']);
    return run ? json(run === llmAgentRuns[0] ? llmAgentRunDetail : run) : problem(404, 'Agent run not found');
  }),
];
