import * as z from 'zod';

/*
 * LLM observability, back office: the LLM configuration as it runs, the
 * intents' versions, every recorded LLM run, the agent runs, the ratings.
 *
 * Free-form maps (a profile's `settings`, the prompts keyed by id, an output schema, a run's
 * `payload`, an agent run's `inputs` / `finalState`, a step's `output`, an intent version's
 * `definition` / `profileConfig`) are kept exactly as the backend stores them: the endpoint does
 * not camel-case their keys (see `LLM_OPAQUE_KEYS`), so what the operator reads, copies or
 * exports is the real JSON.
 */

// Enums
export const llmRunStatusEnum = z.enum(['succeeded', 'failed', 'cancelled']);
export type LlmRunStatus = z.infer<typeof llmRunStatusEnum>;

export const llmAgentRunStatusEnum = z.enum(['running', 'succeeded', 'failed']);
export type LlmAgentRunStatus = z.infer<typeof llmAgentRunStatusEnum>;

export const llmModalityEnum = z.enum(['text', 'image']);
export type LlmModality = z.infer<typeof llmModalityEnum>;

export const llmRatingEnum = z.enum(['up', 'down']);
export type LlmRating = z.infer<typeof llmRatingEnum>;

export const llmRaterTypeEnum = z.enum(['user', 'operator']);
export type LlmRaterType = z.infer<typeof llmRaterTypeEnum>;

/**
 * The keys whose value the LLM endpoint passes on as received (snake_case keys kept): their
 * content is data the models recorded, not part of the API's shape.
 */
export const LLM_OPAQUE_KEYS: ReadonlySet<string> = new Set([
  'settings',
  'systemPrompts',
  'userPrompts',
  'codePrompts',
  'outputSchema',
  'payload',
  'inputs',
  'finalState',
  'output',
  'definition',
  'profileConfig',
  // Keyed by template ids (`summary/system`), which camel-casing would rewrite.
  'promptReplacements',
]);

const jsonObjectSchema = z.record(z.string(), z.unknown());

// ── Configuration ───────────────────────────────────────────────────────────

/** A named configuration of a model (several profiles can be the same model). Never a credential. */
export const readLlmProfileSchema = z.object({
  name: z.string().nullable(),
  provider: z.string().nullable(),
  model: z.string().nullable(),
  settings: jsonObjectSchema.nullable(),
});
export type ReadLlmProfile = z.infer<typeof readLlmProfileSchema>;

/** A profile an intent runs on: its baseline, or one of its fallbacks. */
/** A template a profile sends instead of one of the intent's: its id and text. */
export const readLlmPromptReplacementSchema = z.object({
  template: z.string().nullable(),
  text: z.string().nullable(),
});
export type ReadLlmPromptReplacement = z.infer<typeof readLlmPromptReplacementSchema>;

export const readLlmProfileRefSchema = z.object({
  profile: z.string().nullable(),
  effort: z.string().nullable(),
  provider: z.string().nullable(),
  model: z.string().nullable(),
  /** The intent's templates this profile sends others instead of, by the replaced template's id. */
  promptReplacements: z.record(z.string(), readLlmPromptReplacementSchema).nullable(),
});
export type ReadLlmProfileRef = z.infer<typeof readLlmProfileRefSchema>;

export const readLlmConfigIntentSchema = z.object({
  name: z.string().nullable(),
  modality: llmModalityEnum.nullable(),
  description: z.string().nullable(),
  structuredOutput: z.boolean().nullable(),
  outputType: z.string().nullable(),
  inputs: z.array(z.string()).nullable(),
  outputSchema: jsonObjectSchema.nullable(),
  /** Prompt template id → text. */
  systemPrompts: z.record(z.string(), z.string()).nullable(),
  userPrompts: z.record(z.string(), z.string()).nullable(),
  /** Prompts written in code, by key. */
  codePrompts: z.record(z.string(), z.string()).nullable(),
  /** Declared under `app.ai.intents`; `false` = served by the default profile. */
  configured: z.boolean().nullable(),
  baseline: readLlmProfileRefSchema.nullable(),
  /** The fallbacks, by priority. */
  executionProfiles: z.array(readLlmProfileRefSchema).nullable(),
  /** The version this instance runs. */
  currentVersionId: z.uuid().nullable(),
  currentVersion: z.number().nullable(),
  /** The highest-numbered version: above the current one after a rollback (a reverted change runs under its old number). */
  latestVersionId: z.uuid().nullable(),
  latestVersion: z.number().nullable(),
});
export type ReadLlmConfigIntent = z.infer<typeof readLlmConfigIntentSchema>;

export const readLlmConfigSchema = z.object({
  generatedAt: z.iso.datetime().nullable(),
  defaultProfile: z.string().nullable(),
  /** Absent, like `imageProfiles`, from an API without an image modality. */
  defaultImageProfile: z.string().nullish(),
  profiles: z.array(readLlmProfileSchema).nullable(),
  imageProfiles: z.array(readLlmProfileSchema).nullish(),
  intents: z.array(readLlmConfigIntentSchema).nullable(),
});
export type ReadLlmConfig = z.infer<typeof readLlmConfigSchema>;

// ── Intent versions ─────────────────────────────────────────────────────────

export const llmIntentVersionProfileRoleEnum = z.enum(['baseline', 'fallback']);
export type LlmIntentVersionProfileRole = z.infer<typeof llmIntentVersionProfileRoleEnum>;

export const readLlmIntentVersionProfileSchema = z.object({
  role: llmIntentVersionProfileRoleEnum.nullable(),
  priority: z.number().nullable(),
  profile: z.string().nullable(),
  effort: z.string().nullable(),
  provider: z.string().nullable(),
  model: z.string().nullable(),
  profileConfig: jsonObjectSchema.nullable(),
});
export type ReadLlmIntentVersionProfile = z.infer<typeof readLlmIntentVersionProfileSchema>;

/** A stored version of an intent: a new one whenever its definition (code, prompts, profiles) changes. */
export const readLlmIntentVersionSchema = z.object({
  id: z.uuid().nullable(),
  name: z.string().nullable(),
  version: z.number().nullable(),
  contentHash: z.string().nullable(),
  modality: llmModalityEnum.nullable(),
  description: z.string().nullable(),
  structuredOutput: z.boolean().nullable(),
  outputType: z.string().nullable(),
  inputs: z.array(z.string()).nullable(),
  outputSchema: jsonObjectSchema.nullable(),
  systemPromptIds: z.array(z.string()).nullable(),
  userPromptIds: z.array(z.string()).nullable(),
  definition: jsonObjectSchema.nullable(),
  profiles: z.array(readLlmIntentVersionProfileSchema).nullable(),
  createdAt: z.iso.datetime().nullable(),
  lastRegisteredAt: z.iso.datetime().nullable(),
});
export type ReadLlmIntentVersion = z.infer<typeof readLlmIntentVersionSchema>;

// ── Runs ────────────────────────────────────────────────────────────────────

export const readLlmRunRatingSchema = z.object({
  id: z.uuid().nullable(),
  runId: z.uuid().nullable(),
  raterType: llmRaterTypeEnum.nullable(),
  raterId: z.uuid().nullable(),
  rating: llmRatingEnum.nullable(),
  comment: z.string().nullable(),
  createdAt: z.iso.datetime().nullable(),
  updatedAt: z.iso.datetime().nullable(),
});
export type ReadLlmRunRating = z.infer<typeof readLlmRunRatingSchema>;

/** The workspace of a run, as the run's nested `organization.fields(id,name)` returns it. */
export const readLlmRunOrganizationSchema = z.object({
  id: z.uuid().nullable(),
  name: z.string().nullable(),
});
export type ReadLlmRunOrganization = z.infer<typeof readLlmRunOrganizationSchema>;

/** The user of a run, as `user.fields(id,email,first_name,last_name)` returns it. */
export const readLlmRunUserSchema = z.object({
  id: z.uuid().nullable(),
  email: z.string().nullable(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
});
export type ReadLlmRunUser = z.infer<typeof readLlmRunUserSchema>;

/** Another attempt of the same call, as a run's `attempts` lists it. */
export const readLlmRunAttemptSchema = z.object({
  id: z.uuid().nullable(),
  attempt: z.number().nullable(),
  status: llmRunStatusEnum.nullable(),
  profile: z.string().nullable(),
  model: z.string().nullable(),
  error: z.string().nullable(),
  durationMs: z.number().nullable(),
  createdAt: z.iso.datetime().nullable(),
});
export type ReadLlmRunAttempt = z.infer<typeof readLlmRunAttemptSchema>;

/** One recorded LLM call attempt. */
export const readLlmRunSchema = z.object({
  id: z.uuid().nullable(),
  invocationId: z.uuid().nullable(),
  attempt: z.number().nullable(),
  createdAt: z.iso.datetime().nullable(),
  durationMs: z.number().nullable(),
  status: llmRunStatusEnum.nullable(),
  error: z.string().nullable(),
  intent: z.string().nullable(),
  intentVersionId: z.uuid().nullable(),
  intentVersion: z.number().nullable(),
  profile: z.string().nullable(),
  effort: z.string().nullable(),
  provider: z.string().nullable(),
  model: z.string().nullable(),
  modality: llmModalityEnum.nullable(),
  streaming: z.boolean().nullable(),
  structuredOutput: z.boolean().nullable(),
  organizationId: z.uuid().nullable(),
  organization: readLlmRunOrganizationSchema.nullable(),
  userId: z.uuid().nullable(),
  user: readLlmRunUserSchema.nullable(),
  jobId: z.uuid().nullable(),
  conversationId: z.string().nullable(),
  /** What bound the run's context: `http`, `mcp`, a job runner… */
  contextSource: z.string().nullable(),
  agentRunId: z.string().nullable(),
  agentStep: z.string().nullable(),
  agentStepExecution: z.number().nullable(),
  inputTokens: z.number().nullable(),
  outputTokens: z.number().nullable(),
  cacheReadTokens: z.number().nullable(),
  cacheWriteTokens: z.number().nullable(),
  costUsd: z.number().nullable(),
  costSource: z.string().nullable(),
  learningAllowed: z.boolean().nullable(),
  /** Messages, options, schema, tool calls and output, keys as stored: read it with `parseLlmRunPayload`. */
  payload: jsonObjectSchema.nullable(),
  payloadStored: z.boolean().nullable(),
  payloadBytes: z.number().nullable(),
  payloadSha256: z.string().nullable(),
  /** Every attempt of the same call, this one included, in order. */
  attempts: z.array(readLlmRunAttemptSchema).nullable(),
  ratings: z.array(readLlmRunRatingSchema).nullable(),
  ratingsUp: z.number().nullable(),
  ratingsDown: z.number().nullable(),
});
export type ReadLlmRun = z.infer<typeof readLlmRunSchema>;

/**
 * The totals of every run a filter matches (`GET /admin/llm/runs/_summary`), whatever the page:
 * runs without a cost (failed attempts) count in `runs` and `unpricedRuns`, not in `costUsd`.
 */
export const readLlmRunSummarySchema = z.object({
  runs: z.number(),
  costUsd: z.number(),
  inputTokens: z.number(),
  outputTokens: z.number(),
  unpricedRuns: z.number(),
});
export type ReadLlmRunSummary = z.infer<typeof readLlmRunSummarySchema>;

/** The operator's rating of a run (`PUT /admin/llm/runs/{id}/operator-rating`). */
export const rateLlmRunSchema = z.object({
  rating: llmRatingEnum,
  comment: z.string().max(4000, 'The comment must be at most 4000 characters').optional(),
});
export type RateLlmRun = z.infer<typeof rateLlmRunSchema>;

// ── Run payload (keys as stored, snake_case) ────────────────────────────────

const llmMessageToolCallSchema = z.object({
  id: z.string().nullish(),
  name: z.string().nullish(),
  arguments: z.string().nullish(),
});

const llmMessageToolResponseSchema = z.object({
  id: z.string().nullish(),
  name: z.string().nullish(),
  data: z.string().nullish(),
});

export const llmRunPayloadMessageSchema = z.object({
  role: z.string().nullish(),
  text: z.string().nullish(),
  tool_calls: z.array(llmMessageToolCallSchema).nullish(),
  responses: z.array(llmMessageToolResponseSchema).nullish(),
  /**
   * The media the message carried (images): type, size and hash; `file` names the copy kept with the
   * run (`GET /admin/llm/runs/{id}/files/{file}`), absent when none was kept; `url` when the message
   * pointed at the media instead of carrying it.
   */
  media: z
    .array(
      z.object({
        mime_type: z.string().nullish(),
        bytes: z.number().nullish(),
        sha256: z.string().nullish(),
        file: z.string().nullish(),
        url: z.string().nullish(),
      }),
    )
    .nullish(),
});
export type LlmRunPayloadMessage = z.infer<typeof llmRunPayloadMessageSchema>;

/**
 * A tool the model called during the call, in order: every tool, with the arguments it was given
 * (`input`, the JSON the model sent), its outcome and answer, and how long it ran. The web tools
 * also give the URL they fetched and a finer outcome (`cache_hit`, `budget_exhausted`…).
 */
export const llmRunPayloadToolCallSchema = z.object({
  timestamp: z.string().nullish(),
  tool: z.string().nullish(),
  url: z.string().nullish(),
  outcome: z.string().nullish(),
  response: z.string().nullish(),
  input: z.string().nullish(),
  duration_ms: z.number().nullish(),
});
export type LlmRunPayloadToolCall = z.infer<typeof llmRunPayloadToolCallSchema>;

export type LlmRunPayload = {
  messages: LlmRunPayloadMessage[];
  /** The values each prompt template was filled with, by template id, then by placeholder. */
  promptInputs: Record<string, Record<string, unknown>>;
  toolCalls: LlmRunPayloadToolCall[];
  options: unknown;
  outputSchema: unknown;
  /** The model's answer as received (a JSON text for a structured output). */
  output: unknown;
  nativeUsage: unknown;
  /** Image runs: the prompt's instructions and the generated images. */
  prompt: unknown;
  images: unknown;
};

const isRecordOfRecords = (value: unknown): value is Record<string, Record<string, unknown>> =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.values(value).every((entry) => typeof entry === 'object' && entry !== null && !Array.isArray(entry));

const arrayOf = <T>(schema: z.ZodType<T>, value: unknown): T[] =>
  Array.isArray(value)
    ? value.flatMap((entry) => {
        const parsed = schema.safeParse(entry);
        return parsed.success ? [parsed.data] : [];
      })
    : [];

/**
 * A run's payload, read leniently: the recorder's shape (`LlmRunRecorder#payload`) is not a
 * contract, so an entry that does not match is dropped rather than failing the page, and the raw
 * payload stays one click away.
 */
export function parseLlmRunPayload(payload: Record<string, unknown> | null | undefined): LlmRunPayload | null {
  if (!payload) return null;
  return {
    messages: arrayOf(llmRunPayloadMessageSchema, payload['messages']),
    promptInputs: isRecordOfRecords(payload['prompt_inputs']) ? payload['prompt_inputs'] : {},
    toolCalls: arrayOf(llmRunPayloadToolCallSchema, payload['tool_calls']),
    options: payload['options'] ?? null,
    outputSchema: payload['output_schema'] ?? null,
    output: payload['output'] ?? null,
    nativeUsage: payload['native_usage'] ?? null,
    prompt: payload['prompt'] ?? null,
    images: payload['images'] ?? null,
  };
}

// ── Agent runs ──────────────────────────────────────────────────────────────

export const readLlmAgentRunStepSchema = z.object({
  id: z.uuid().nullable(),
  step: z.string().nullable(),
  execution: z.number().nullable(),
  status: z.string().nullable(),
  endedAt: z.iso.datetime().nullable(),
  durationMs: z.number().nullable(),
  error: z.string().nullable(),
  usedIntents: z.array(z.string()).nullable(),
  usedPromptIds: z.array(z.string()).nullable(),
  output: jsonObjectSchema.nullable(),
  /** Whether the state the step received is kept whole (to replay the step alone); downloaded on its own. */
  inputKept: z.boolean().nullable().optional(),
  /** That input's size as JSON. */
  inputBytes: z.number().nullable().optional(),
});
export type ReadLlmAgentRunStep = z.infer<typeof readLlmAgentRunStepSchema>;

export const readLlmAgentRunSchema = z.object({
  /** Not a UUID: the agent framework's own run id. */
  id: z.string().nullable(),
  agent: z.string().nullable(),
  parentRunId: z.string().nullable(),
  replayedStep: z.string().nullable(),
  status: llmAgentRunStatusEnum.nullable(),
  startedAt: z.iso.datetime().nullable(),
  endedAt: z.iso.datetime().nullable(),
  durationMs: z.number().nullable(),
  error: z.string().nullable(),
  organizationId: z.uuid().nullable(),
  organization: readLlmRunOrganizationSchema.nullable(),
  userId: z.uuid().nullable(),
  user: readLlmRunUserSchema.nullable(),
  jobId: z.uuid().nullable(),
  conversationId: z.string().nullable(),
  contextSource: z.string().nullable(),
  inputs: jsonObjectSchema.nullable(),
  finalState: jsonObjectSchema.nullable(),
  steps: z.array(readLlmAgentRunStepSchema).nullable(),
  llmRuns: z.array(readLlmRunSchema).nullable(),
});
export type ReadLlmAgentRun = z.infer<typeof readLlmAgentRunSchema>;
