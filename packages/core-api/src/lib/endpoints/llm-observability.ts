import {
  LLM_OPAQUE_KEYS,
  RateLlmRun,
  ReadLlmAgentRun,
  ReadLlmConfig,
  ReadLlmIntentVersion,
  ReadLlmRun,
  ReadLlmRunRating,
  ReadLlmRunSummary,
} from '@skeleton/core-api-models';
import { ApiClient } from '../api-client/api-client';
import { ApiError } from '../api-client/api-error';
import { camelizeKeys, camelizeKeysExcept } from '../api-client/key-case';
import {
  ApiCollectionResponse,
  FieldQuery,
  GetCollectionQueryParams,
  GetQueryByIdParams,
} from '../types';
import { serializeFieldsQuery } from '../utils/serialize-fields-query';

const BASE = '/api/v1/admin/llm';

// Every id goes into the path encoded: an id taken from a link (`/llm/runs/:id`) must not be able
// to point the operator's authenticated request at another endpoint (`../`).

/** `GET /admin/llm/intents`: one intent's versions, newest first. */
export interface GetLlmIntentVersionsFilter {
  name?: string;
}

/** `GET /admin/llm/runs` (and its export): every criterion is optional, they all apply. */
export interface GetLlmRunsFilter {
  organizationId?: string;
  /** Only the runs with no workspace (shared data, gaps in the context). */
  withoutOrganization?: boolean;
  userId?: string;
  intent?: string;
  status?: string;
  /** ISO instants: created at or after `from`, before `to`. */
  from?: string;
  to?: string;
  learningAllowed?: boolean;
  agentRunId?: string;
  invocationId?: string;
  jobId?: string;
}

/** `GET /admin/llm/agent-runs`. */
export interface GetLlmAgentRunsFilter {
  organizationId?: string;
  userId?: string;
  agent?: string;
  status?: string;
  jobId?: string;
  from?: string;
  to?: string;
}

export interface ExportLlmRunsOptions {
  /** Adds each run's messages and output to its line. */
  includePayloads?: boolean;
  /** At most 1,000 runs (the API's cap). */
  limit?: number;
}

const parseOrKeep = (data: unknown): unknown => {
  if (typeof data !== 'string') {
    return data;
  }
  try {
    return JSON.parse(data);
  } catch {
    return data;
  }
};

/** An error body as the client's own transform hands it to `ApiError`: parsed, its keys camel-cased. */
const errorBody = (data: unknown): unknown => camelizeKeys(parseOrKeep(data));

/** Bytes as axios hands them: compared by tag, since an ArrayBuffer of another realm fails `instanceof`. */
const isArrayBuffer = (data: unknown): data is ArrayBuffer =>
  Object.prototype.toString.call(data) === '[object ArrayBuffer]';

/** Drops the criteria left empty, so that the query string carries only what applies. */
const definedOnly = (filters: object | undefined) =>
  Object.fromEntries(
    Object.entries(filters ?? {}).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  );

/**
 * Back office (super admin): the LLM configuration as it runs, the intents' versions, the recorded
 * LLM runs and agent runs, the operator's rating.
 *
 * Reads bypass the client's camel-casing of the whole body: the DTO keys are camel-cased here,
 * but the recorded data (`LLM_OPAQUE_KEYS`: payloads, schemas, prompts by id, settings, agent
 * state) keeps its keys exactly as the backend stores them.
 */
export class LlmObservabilityEndpoint {
  constructor(private client: ApiClient) {}

  private async getRaw<T>(
    endpoint: string,
    params: Record<string, unknown>,
  ): Promise<{ data: T; headers: Record<string, unknown> }> {
    const response = await this.client.request<string>(endpoint, {
      method: 'GET',
      params,
      responseType: 'text',
      // Replaces the instance's transforms, the camel-casing included; parsed below instead. An error
      // body is parsed here, so that the client's ApiError still carries the API's message.
      transformResponse: [(data, _headers, status) => (status !== undefined && status >= 400 ? errorBody(data) : data)],
    });
    let body: unknown = null;
    try {
      body = response.data ? JSON.parse(response.data) : null;
    } catch {
      // A 2xx that is not JSON (a proxy's or a login page's HTML): an error the pages can show.
      throw new ApiError({ httpCode: 502, errorCode: 0, statusCode: 502, error: 'The API answered with something that is not JSON', parametersErrors: {} });
    }
    return {
      data: camelizeKeysExcept<T>(body, LLM_OPAQUE_KEYS),
      headers: response.headers as Record<string, unknown>,
    };
  }

  private async getOne<T>(endpoint: string, fields?: FieldQuery<T>): Promise<T> {
    const { data } = await this.getRaw<T>(endpoint, {
      fields: fields ? serializeFieldsQuery(fields) : undefined,
    });
    return data;
  }

  private async getMany<T, F>(
    endpoint: string,
    params: GetCollectionQueryParams<T, F>,
  ): Promise<ApiCollectionResponse<T>> {
    const { fields, offset, limit, filters, staticParams, sort } = params;
    const { data, headers } = await this.getRaw<T[]>(endpoint, {
      fields: fields ? serializeFieldsQuery(fields) : undefined,
      offset,
      limit,
      ...definedOnly(staticParams as object | undefined),
      ...definedOnly(filters),
      sort,
    });
    // Raw header names (lower case): the camel-casing transform did not run on them either.
    return {
      data: data ?? [],
      pagination: {
        count: Number(headers['x-total-count'] ?? 0),
        limit: Number(headers['x-limit'] ?? limit),
        offset: Number(headers['x-offset'] ?? offset),
      },
    };
  }

  private async download(endpoint: string, params?: Record<string, unknown>): Promise<Blob> {
    const response = await this.client.request<Blob>(endpoint, {
      method: 'GET',
      params,
      // Bytes rather than a Blob: an error body can then be read here, synchronously, so that the
      // client's ApiError carries the API's message instead of the status text.
      responseType: 'arraybuffer',
      transformResponse: [
        (data, headers, status) => {
          if (status !== undefined && status >= 400) {
            return errorBody(isArrayBuffer(data) ? new TextDecoder().decode(data) : data);
          }
          const type = headers?.['content-type'];
          return new Blob([data], typeof type === 'string' ? { type } : undefined);
        },
      ],
    });
    return response.data;
  }

  // ── Configuration ─────────────────────────────────────────────────────────

  /** Profiles (never a credential), default profiles, and every intent with its chain and current version. */
  async getLlmConfig(): Promise<ReadLlmConfig> {
    return this.getOne<ReadLlmConfig>(`${BASE}/config`);
  }

  /** The same, as the JSON file the API names (`skeleton-llm-config-<date>.json`). */
  async exportLlmConfig(): Promise<Blob> {
    return this.download(`${BASE}/config/_export`);
  }

  async getLlmIntentVersions(
    params: GetCollectionQueryParams<ReadLlmIntentVersion, GetLlmIntentVersionsFilter>,
  ): Promise<ApiCollectionResponse<ReadLlmIntentVersion>> {
    return this.getMany(`${BASE}/intents`, params);
  }

  /** Without `fields`, every field of the version (definition and profile chain included). */
  async getLlmIntentVersion(params: GetQueryByIdParams<ReadLlmIntentVersion>): Promise<ReadLlmIntentVersion> {
    return this.getOne(`${BASE}/intents/${encodeURIComponent(params.id)}`, params.fields);
  }

  // ── Runs ──────────────────────────────────────────────────────────────────

  /** One row per attempt, newest first by default. */
  async getLlmRuns(
    params: GetCollectionQueryParams<ReadLlmRun, GetLlmRunsFilter>,
  ): Promise<ApiCollectionResponse<ReadLlmRun>> {
    return this.getMany(`${BASE}/runs`, params);
  }

  /** The totals of every run the filters match: count, cost, tokens. */
  async getLlmRunsSummary(filters: GetLlmRunsFilter): Promise<ReadLlmRunSummary> {
    const { data } = await this.getRaw<ReadLlmRunSummary>(`${BASE}/runs/_summary`, definedOnly(filters));
    return data;
  }

  /** Without `fields`, the detail set: payload, the call's attempts, the ratings. */
  async getLlmRun(params: GetQueryByIdParams<ReadLlmRun>): Promise<ReadLlmRun> {
    return this.getOne(`${BASE}/runs/${encodeURIComponent(params.id)}`, params.fields);
  }

  /** JSON Lines (one run per line, newest first) for the given filters. */
  async exportLlmRuns(filters: GetLlmRunsFilter, options: ExportLlmRunsOptions = {}): Promise<Blob> {
    return this.download(`${BASE}/runs/_export`, {
      ...definedOnly(filters),
      includePayloads: options.includePayloads ?? false,
      ...(options.limit !== undefined ? { limit: options.limit } : {}),
    });
  }

  /** The run's whole payload as a JSON file, whether its row holds it or the storage does. */
  async downloadLlmRunPayload(id: string): Promise<Blob> {
    return this.download(`${BASE}/runs/${encodeURIComponent(id)}/payload`);
  }

  /** One of the files kept with a run (an image its call sent), by the `file` name its message gives. */
  async getLlmRunFile(id: string, file: string): Promise<Blob> {
    return this.download(`${BASE}/runs/${encodeURIComponent(id)}/files/${encodeURIComponent(file)}`);
  }

  /** The calling operator's rating of the run: created, or replaced. */
  async rateLlmRun(id: string, data: RateLlmRun): Promise<ReadLlmRunRating> {
    return this.client.put<ReadLlmRunRating>(`${BASE}/runs/${encodeURIComponent(id)}/operator-rating`, data);
  }

  /** Removes the calling operator's rating (204). */
  async deleteLlmRunRating(id: string): Promise<void> {
    return this.client.delete<void>(`${BASE}/runs/${encodeURIComponent(id)}/operator-rating`);
  }

  // ── Agent runs ────────────────────────────────────────────────────────────

  async getLlmAgentRuns(
    params: GetCollectionQueryParams<ReadLlmAgentRun, GetLlmAgentRunsFilter>,
  ): Promise<ApiCollectionResponse<ReadLlmAgentRun>> {
    return this.getMany(`${BASE}/agent-runs`, params);
  }

  /** The state a step received, whole, as a JSON file: what replaying the step alone starts from. */
  async downloadLlmAgentRunStepInput(runId: string, stepId: string): Promise<Blob> {
    return this.download(`${BASE}/agent-runs/${encodeURIComponent(runId)}/steps/${encodeURIComponent(stepId)}/input`);
  }

  /** Without `fields`, everything: inputs, final state, steps and the LLM runs. */
  async getLlmAgentRun(params: GetQueryByIdParams<ReadLlmAgentRun>): Promise<ReadLlmAgentRun> {
    return this.getOne(`${BASE}/agent-runs/${encodeURIComponent(params.id)}`, params.fields);
  }
}
