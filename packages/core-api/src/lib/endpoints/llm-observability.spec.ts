import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../api-client/api-client';
import { LlmObservabilityEndpoint } from './llm-observability';

const client = {
  request: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
};

const endpoint = new LlmObservabilityEndpoint(client as unknown as ApiClient);

const RUN_ID = '0f000000-0000-4000-8000-000000000001';

/** What axios hands back once the instance's transforms are bypassed: the body as text. */
const textResponse = (body: unknown, headers: Record<string, string> = {}) => ({
  data: JSON.stringify(body),
  headers,
});

beforeEach(() => vi.clearAllMocks());

describe('LlmObservabilityEndpoint — reads', () => {
  it('camel-cases the DTO keys but keeps the recorded payload as stored', async () => {
    client.request.mockResolvedValue(
      textResponse({
        id: RUN_ID,
        input_tokens: 12,
        cost_usd: 0.0042,
        organization: { id: 'o1', name: 'Acme' },
        payload: {
          messages: [{ role: 'user', text: 'Hi', tool_calls: [] }],
          output_schema: { properties: { first_name: { type: 'string' } } },
          output: '{"first_name":"Ada"}',
        },
        attempts: [{ id: RUN_ID, duration_ms: 900 }],
      }),
    );

    const run = await endpoint.getLlmRun({ id: RUN_ID });

    expect(run.inputTokens).toBe(12);
    expect(run.costUsd).toBe(0.0042);
    expect(run.attempts?.[0].durationMs).toBe(900);
    expect(run.payload).toEqual({
      messages: [{ role: 'user', text: 'Hi', tool_calls: [] }],
      output_schema: { properties: { first_name: { type: 'string' } } },
      output: '{"first_name":"Ada"}',
    });
  });

  it('keeps prompt ids and profile settings as stored in the configuration', async () => {
    client.request.mockResolvedValue(
      textResponse({
        default_profile: 'sonnet',
        profiles: [{ name: 'sonnet', provider: 'bedrock', model: 'm', settings: { max_tokens: 8000 } }],
        intents: [
          {
            name: 'extract_value_and_messaging',
            structured_output: true,
            system_prompts: { 'summary.key_points_system': 'You are…' },
            execution_profiles: [{ profile: 'haiku', effort: null }],
          },
        ],
      }),
    );

    const config = await endpoint.getLlmConfig();

    expect(client.request).toHaveBeenCalledWith(
      '/api/v1/admin/llm/config',
      expect.objectContaining({ method: 'GET', responseType: 'text' }),
    );
    expect(config.defaultProfile).toBe('sonnet');
    expect(config.profiles?.[0].settings).toEqual({ max_tokens: 8000 });
    expect(config.intents?.[0].structuredOutput).toBe(true);
    expect(config.intents?.[0].systemPrompts).toEqual({ 'summary.key_points_system': 'You are…' });
    expect(config.intents?.[0].executionProfiles).toEqual([{ profile: 'haiku', effort: null }]);
  });

  it('sends the filters it was given, drops the empty ones, and reads the raw pagination headers', async () => {
    client.request.mockResolvedValue(
      textResponse([{ id: RUN_ID }], { 'x-total-count': '42', 'x-limit': '10', 'x-offset': '20' }),
    );

    const result = await endpoint.getLlmRuns({
      offset: 20,
      limit: 10,
      fields: { id: null, organization: { fields: { id: null, name: null } } },
      filters: { intent: 'summarize_document', status: '', organizationId: undefined, learningAllowed: false },
      sort: { field: 'createdAt', direction: 'desc' },
    });

    expect(client.request).toHaveBeenCalledWith('/api/v1/admin/llm/runs', {
      method: 'GET',
      params: {
        fields: 'id,organization.fields(id,name)',
        offset: 20,
        limit: 10,
        intent: 'summarize_document',
        learningAllowed: false,
        sort: { field: 'createdAt', direction: 'desc' },
      },
      responseType: 'text',
      transformResponse: [expect.any(Function)],
    });
    expect(result).toEqual({ data: [{ id: RUN_ID }], pagination: { count: 42, limit: 10, offset: 20 } });
  });

  it('keeps an agent run id as given in the path, escaped', async () => {
    client.request.mockResolvedValue(textResponse({ id: 'report/run 1', final_state: { document_id: 'd' } }));

    const run = await endpoint.getLlmAgentRun({ id: 'report/run 1' });

    expect(client.request.mock.calls[0][0]).toBe('/api/v1/admin/llm/agent-runs/report%2Frun%201');
    expect(run.finalState).toEqual({ document_id: 'd' });
  });

  it('escapes a run id taken from a link, so that it cannot reach another endpoint', async () => {
    client.request.mockResolvedValue(textResponse({ id: 'x' }));
    client.put.mockResolvedValue({ id: 'rt1', rating: 'up' });

    await endpoint.getLlmRun({ id: '../../users' });
    await endpoint.getLlmIntentVersion({ id: '../config' });
    await endpoint.rateLlmRun('../../organizations', { rating: 'up' });

    expect(client.request.mock.calls[0][0]).toBe('/api/v1/admin/llm/runs/..%2F..%2Fusers');
    expect(client.request.mock.calls[1][0]).toBe('/api/v1/admin/llm/intents/..%2Fconfig');
    expect(client.put.mock.calls[0][0]).toBe('/api/v1/admin/llm/runs/..%2F..%2Forganizations/operator-rating');
  });
});

describe('LlmObservabilityEndpoint — exports and ratings', () => {
  it('downloads the runs of the current filters as a blob, payloads on request', async () => {
    const blob = new Blob(['{}\n']);
    client.request.mockResolvedValue({ data: blob });

    const result = await endpoint.exportLlmRuns(
      { organizationId: 'o1', withoutOrganization: undefined, from: '2026-10-01T00:00:00.000Z' },
      { includePayloads: true },
    );

    expect(client.request).toHaveBeenCalledWith('/api/v1/admin/llm/runs/_export', {
      method: 'GET',
      params: { organizationId: 'o1', from: '2026-10-01T00:00:00.000Z', includePayloads: true },
      responseType: 'arraybuffer',
      transformResponse: [expect.any(Function)],
    });
    expect(result).toBe(blob);
  });

  it('turns downloaded bytes into a typed blob, and an error body into what the API said', async () => {
    client.request.mockResolvedValue({ data: new Blob() });
    await endpoint.downloadLlmRunPayload(RUN_ID);
    const [transform] = client.request.mock.calls[0][1].transformResponse;

    const file = transform(new TextEncoder().encode('{"a":1}').buffer, { 'content-type': 'application/json' }, 200);
    const error = transform(new TextEncoder().encode('{"error":"Not your run","error_code":4031}').buffer, {}, 403);

    expect(file).toBeInstanceOf(Blob);
    expect(file.type).toBe('application/json');
    expect(file.size).toBe('{"a":1}'.length);
    // Camel-cased as the client's own transform would: ApiError reads `errorCode`.
    expect(error).toEqual({ error: 'Not your run', errorCode: 4031 });
  });

  it('camel-cases a JSON read\'s error body, so that ApiError gets its code', async () => {
    client.request.mockResolvedValue({ data: '{}', headers: {} });
    await endpoint.getLlmConfig();
    const [transform] = client.request.mock.calls[0][1].transformResponse;

    expect(transform('{"error":"Denied","error_code":4030,"parameters_errors":{"from":["bad"]}}', {}, 403)).toEqual({
      error: 'Denied',
      errorCode: 4030,
      parametersErrors: { from: ['bad'] },
    });
    expect(transform('{"a_b":1}', {}, 200)).toBe('{"a_b":1}');
  });

  it("downloads a step's input on its run's path, ids escaped", async () => {
    client.request.mockResolvedValue({ data: new Blob() });

    await endpoint.downloadLlmAgentRunStepInput('report/run 1', 'step-1');

    expect(client.request.mock.calls[0][0]).toBe('/api/v1/admin/llm/agent-runs/report%2Frun%201/steps/step-1/input');
    expect(client.request.mock.calls[0][1]).toMatchObject({ method: 'GET', responseType: 'arraybuffer' });
  });

  it('PUTs the operator rating and DELETEs it on the same path', async () => {
    client.put.mockResolvedValue({ id: 'rt1', rating: 'down' });

    await endpoint.rateLlmRun(RUN_ID, { rating: 'down', comment: 'Invented a revenue figure' });
    await endpoint.deleteLlmRunRating(RUN_ID);

    expect(client.put).toHaveBeenCalledWith(`/api/v1/admin/llm/runs/${RUN_ID}/operator-rating`, {
      rating: 'down',
      comment: 'Invented a revenue figure',
    });
    expect(client.delete).toHaveBeenCalledWith(`/api/v1/admin/llm/runs/${RUN_ID}/operator-rating`);
  });
});
