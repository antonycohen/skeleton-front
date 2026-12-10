import {
  readLlmAgentRunSchema,
  readLlmAgentRunStepSchema,
  readLlmConfigIntentSchema,
  readLlmConfigSchema,
  readLlmIntentVersionSchema,
  readLlmRunAttemptSchema,
  readLlmRunRatingSchema,
  readLlmRunSchema,
  type ReadLlmAgentRun,
  type ReadLlmAgentRunStep,
  type ReadLlmConfigIntent,
  type ReadLlmConfig,
  type ReadLlmIntentVersion,
  type ReadLlmRun,
} from '@skeleton/core-api-models';
import { backOfficeOrganizations } from './organizations';
import { daysAgo, make, uuid } from './make';
import { connectedUser, USER_ID } from './session';
import { users } from './users';

/**
 * LLM observability fixtures (back office): the configuration, intent versions, runs and agent
 * runs. The recorded data (payloads, schemas, prompts by id, settings, agent state) is written with
 * the keys the backend stores — snake_case, never camelCase — since the endpoint passes it on as is
 * and the mock API snake-cases every body anyway.
 */
const LLM = '11000000';
export const llmId = (n: number) => uuid(n, LLM);

const minutesAfter = (iso: string, minutes: number) => new Date(new Date(iso).getTime() + minutes * 60_000).toISOString();

// ── Configuration ───────────────────────────────────────────────────────────

const KEY_POINTS_SCHEMA = {
  type: 'object',
  properties: {
    main_point: { type: ['string', 'null'] },
    key_points: { type: 'array', items: { type: 'string' } },
  },
  required: ['main_point', 'key_points'],
};

const intent = (overrides: Partial<ReadLlmConfigIntent>): ReadLlmConfigIntent =>
  make(readLlmConfigIntentSchema, {
    modality: 'text',
    structuredOutput: false,
    inputs: [],
    systemPrompts: {},
    userPrompts: {},
    codePrompts: {},
    configured: true,
    executionProfiles: [],
    ...overrides,
  });

export const llmConfig: ReadLlmConfig = make(readLlmConfigSchema, {
  generatedAt: daysAgo(0),
  defaultProfile: 'sonnet-default',
  defaultImageProfile: 'gemini-image',
  // Profile settings keep the configuration's own names (camelCase, as LlmModelProperties binds them).
  profiles: [
    {
      name: 'haiku-fast',
      provider: 'BEDROCK',
      model: 'eu.anthropic.claude-haiku-4-5-20251001-v1:0',
      settings: {
        provider: 'BEDROCK',
        model: 'eu.anthropic.claude-haiku-4-5-20251001-v1:0',
        awsRegion: 'eu-west-1',
        allowDataCollection: false,
        cacheStrategy: 'SYSTEM_AND_TOOLS',
        temperature: 0.2,
        maxTokens: 32768,
        requestTimeout: 'PT5M',
        hedgeDelay: 'PT2M30S',
      },
    },
    {
      name: 'sonnet-default',
      provider: 'BEDROCK',
      model: 'eu.anthropic.claude-sonnet-4-6',
      settings: {
        provider: 'BEDROCK',
        model: 'eu.anthropic.claude-sonnet-4-6',
        awsRegion: 'eu-west-1',
        allowDataCollection: false,
        cacheStrategy: 'SYSTEM_AND_TOOLS',
        temperature: 0.4,
        maxTokens: 32768,
        requestTimeout: 'PT5M',
        hedgeDelay: 'PT2M30S',
        inputCostPerMtok: 3,
        outputCostPerMtok: 15,
      },
    },
    {
      name: 'kimi-k3',
      provider: 'OPENROUTER',
      model: 'moonshotai/kimi-k3',
      settings: {
        provider: 'OPENROUTER',
        model: 'moonshotai/kimi-k3',
        temperature: 1,
        maxTokens: 200000,
        reasoningEffort: 'MAX',
        requestTimeout: 'PT20M',
        inputCostPerMtok: 2.6,
        outputCostPerMtok: 14.9,
      },
    },
    {
      name: 'gemini-flash',
      provider: 'OPENROUTER',
      model: 'google/gemini-3.7-flash',
      settings: {
        provider: 'OPENROUTER',
        model: 'google/gemini-3.7-flash',
        temperature: 1,
        reasoningEffort: 'HIGH',
        requestTimeout: 'PT5M',
      },
    },
  ],
  imageProfiles: [
    {
      name: 'gemini-image',
      provider: 'openrouter',
      model: 'google/gemini-3-pro-image',
      settings: { provider: 'openrouter', model: 'google/gemini-3-pro-image', size: '1536x1024' },
    },
  ],
  intents: [
    intent({
      name: 'summarize_document',
      description: 'Reads a document and writes its summary.',
      structuredOutput: true,
      outputType: 'DocumentSummary',
      inputs: ['document_url', 'language'],
      outputSchema: { type: 'object', properties: { title: { type: 'string' }, topic: { type: ['string', 'null'] } } },
      systemPrompts: { 'summary.system': 'You summarize documents. Never invent a figure.' },
      userPrompts: { 'summary.user': 'Document: {document_url}\nAnswer in {language}.' },
      baseline: { profile: 'sonnet-default', effort: 'medium', provider: 'bedrock', model: 'eu.anthropic.claude-sonnet-4-6', promptReplacements: {} },
      executionProfiles: [
        {
          profile: 'gemini-flash',
          effort: null,
          provider: 'google_genai',
          model: 'gemini-3.7-flash',
          promptReplacements: {
            'summary.system': {
              template: 'summary.system_gemini',
              text: 'You summarize documents. Answer only from the text; an unknown figure is null.',
            },
          },
        },
        { profile: 'haiku-fast', effort: null, provider: 'bedrock', model: 'eu.anthropic.claude-haiku-4-5', promptReplacements: {} },
      ],
      // A change reverted: v3's definition came back, while v4 stays the highest number.
      currentVersionId: llmId(302),
      currentVersion: 3,
      latestVersionId: llmId(301),
      latestVersion: 4,
    }),
    intent({
      name: 'extract_key_points',
      description: "Extracts a document's main point and key points.",
      structuredOutput: true,
      outputType: 'KeyPoints',
      inputs: ['document_text'],
      outputSchema: KEY_POINTS_SCHEMA,
      systemPrompts: { 'key_points.system': 'You are an analyst. Quote the document, never invent.' },
      baseline: { profile: 'sonnet-default', effort: 'high', provider: 'bedrock', model: 'eu.anthropic.claude-sonnet-4-6', promptReplacements: {} },
      currentVersionId: llmId(311),
      currentVersion: 2,
      latestVersionId: llmId(311),
      latestVersion: 2,
    }),
    intent({
      name: 'chat_reply',
      description: 'The assistant answering the user.',
      inputs: ['conversation'],
      codePrompts: { tone: 'Answer briefly, in the user’s language.' },
      configured: false,
      baseline: { profile: 'sonnet-default', effort: null, provider: 'bedrock', model: 'eu.anthropic.claude-sonnet-4-6', promptReplacements: {} },
      currentVersionId: llmId(321),
      currentVersion: 1,
      latestVersionId: llmId(321),
      latestVersion: 1,
    }),
    intent({
      name: 'generate_illustration',
      modality: 'image',
      description: 'Draws an illustration for a report.',
      inputs: ['brief'],
      codePrompts: { style: 'Flat illustration, muted colors.' },
      baseline: { profile: 'gemini-image', effort: null, provider: 'openrouter', model: 'google/gemini-3-pro-image', promptReplacements: {} },
      currentVersionId: llmId(331),
      currentVersion: 1,
      latestVersionId: llmId(331),
      latestVersion: 1,
    }),
  ],
});

// ── Intent versions ─────────────────────────────────────────────────────────

const intentVersion = (n: number, overrides: Partial<ReadLlmIntentVersion>): ReadLlmIntentVersion =>
  make(readLlmIntentVersionSchema, {
    id: llmId(n),
    modality: 'text',
    structuredOutput: true,
    contentHash: `${n}f3a9c0d2b7e41a8c5d6f0e1b2a3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1`,
    createdAt: daysAgo(40 - n / 10),
    lastRegisteredAt: daysAgo(0),
    ...overrides,
  });

/** A prompt long enough for its diff to fold: v4 rewords a rule and adds the language one. */
const summarySystemPrompt = (version: 'v3' | 'v4') =>
  [
    'You summarize documents from their own text.',
    '',
    '<rules>',
    version === 'v3' ? '- Never invent a figure.' : '- Never invent a figure: leave it null when the document does not say it.',
    '- Quote the topic as the document names it.',
    '- Keep the summary under 300 characters.',
    '- Prefer the introduction over the appendix.',
    '- Ignore the footnotes.',
    '- Ignore the references older than two years.',
    '- A document in several parts is summarized by its main part.',
    '- A place is a city and a country, nothing finer.',
    '- A count is the range the document gives, never a guess.',
    ...(version === 'v4' ? ['- Write every text field in the requested language.'] : []),
    '</rules>',
  ].join('\n');

export const llmIntentVersions: ReadLlmIntentVersion[] = [
  intentVersion(301, {
    name: 'summarize_document',
    version: 4,
    description: 'Reads a document and writes its summary.',
    outputType: 'DocumentSummary',
    inputs: ['document_url', 'language'],
    outputSchema: { type: 'object', properties: { title: { type: 'string' }, topic: { type: ['string', 'null'] } } },
    systemPromptIds: ['summary.system'],
    userPromptIds: ['summary.user'],
    definition: {
      name: 'summarize_document',
      description: 'Reads a document and writes its summary.',
      structured_output: true,
      output_type: 'DocumentSummary',
      inputs: ['document_url', 'language'],
      system_prompts: { 'summary.system': summarySystemPrompt('v4') },
      user_prompts: { 'summary.user': 'Document: {document_url}\nAnswer in {language}.' },
      code_prompts: {},
      profiles: [
        { priority: 0, profile: 'sonnet-default', effort: 'medium', config: { temperature: 0.3, max_tokens: 16000 } },
        {
          priority: 1,
          profile: 'gemini-flash',
          effort: null,
          config: { temperature: 0, max_tokens: 8192 },
          // v4 gives the fallback its own system template.
          prompt_replacements: {
            'summary.system': {
              template: 'summary.system_gemini',
              text: 'You summarize documents. Answer only from the text; an unknown figure is null.',
            },
          },
        },
      ],
    },
    profiles: [
      {
        role: 'baseline',
        priority: 0,
        profile: 'sonnet-default',
        effort: 'medium',
        provider: 'bedrock',
        model: 'eu.anthropic.claude-sonnet-4-6',
        profileConfig: { temperature: 0.3, max_tokens: 16000 },
      },
      {
        role: 'fallback',
        priority: 1,
        profile: 'gemini-flash',
        effort: null,
        provider: 'google_genai',
        model: 'gemini-3.7-flash',
        profileConfig: { temperature: 0, max_tokens: 8192 },
      },
    ],
  }),
  intentVersion(302, {
    name: 'summarize_document',
    version: 3,
    createdAt: daysAgo(20),
    lastRegisteredAt: daysAgo(12),
    definition: {
      name: 'summarize_document',
      description: 'Reads a document.',
      structured_output: true,
      output_type: 'DocumentSummary',
      inputs: ['document_url'],
      system_prompts: { 'summary.system': summarySystemPrompt('v3') },
      user_prompts: { 'summary.user': 'Document: {document_url}' },
      code_prompts: {},
      profiles: [
        { priority: 0, profile: 'sonnet-default', effort: 'low', config: { temperature: 0.3, max_tokens: 16000 } },
        { priority: 1, profile: 'gemini-flash', effort: null, config: { temperature: 0, max_tokens: 8192 } },
      ],
    },
  }),
  intentVersion(311, { name: 'extract_key_points', version: 2 }),
  intentVersion(321, { name: 'chat_reply', version: 1, structuredOutput: false }),
  intentVersion(331, { name: 'generate_illustration', version: 1, modality: 'image', structuredOutput: false }),
];

// ── Runs ────────────────────────────────────────────────────────────────────

const [, lea, hugo] = users;
const [globex, acme, initech] = backOfficeOrganizations;
/** A workspace as a run's nested `organization.fields(id,name)` answers it. */
const runOrganization = (organization: { id?: string | null; name?: string | null }) => ({
  id: organization.id ?? null,
  name: organization.name ?? null,
});
const runUser = (user: typeof connectedUser) => ({
  id: user.id,
  email: user.email,
  firstName: user.firstName,
  lastName: user.lastName,
});

const run = (n: number, overrides: Partial<ReadLlmRun>): ReadLlmRun =>
  make(readLlmRunSchema, {
    id: llmId(n),
    invocationId: llmId(n + 500),
    attempt: 1,
    createdAt: daysAgo(n / 100),
    durationMs: 4_200,
    status: 'succeeded',
    intent: 'summarize_document',
    intentVersionId: llmId(301),
    intentVersion: 4,
    profile: 'sonnet-default',
    provider: 'bedrock',
    model: 'eu.anthropic.claude-sonnet-4-6',
    modality: 'text',
    streaming: false,
    structuredOutput: true,
    organizationId: globex.id,
    organization: runOrganization(globex),
    userId: lea.id,
    user: runUser(lea),
    contextSource: 'http',
    inputTokens: 5_812,
    outputTokens: 640,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    costUsd: 0.027,
    costSource: 'profile_prices',
    learningAllowed: true,
    ratingsUp: 0,
    ratingsDown: 0,
    ...overrides,
  });

const RATED_RUN_ID = llmId(1);
const AGENT_RUN_ID = 'research_report-7f3c2a';

/** The succeeded fallback of a call whose first attempt timed out, rated by two people. */
export const llmRunDetail: ReadLlmRun = run(1, {
  attempt: 2,
  invocationId: llmId(900),
  profile: 'gemini-flash',
  provider: 'google_genai',
  model: 'gemini-3.7-flash',
  intent: 'extract_key_points',
  intentVersionId: llmId(311),
  intentVersion: 2,
  effort: 'high',
  durationMs: 9_340,
  inputTokens: 18_204,
  outputTokens: 1_022,
  cacheReadTokens: 12_000,
  cacheWriteTokens: 0,
  costUsd: 0.0061,
  costSource: 'provider',
  jobId: llmId(950),
  contextSource: 'job:research_report',
  agentRunId: AGENT_RUN_ID,
  agentStep: 'key_points',
  agentStepExecution: 1,
  payloadStored: false,
  payloadBytes: 48_213,
  payloadSha256: '9c1e0b2d4f6a8c0e2b4d6f8a0c2e4b6d8f0a2c4e6b8d0f2a4c6e8b0d2f4a6c8e',
  payload: {
    messages: [
      { role: 'system', text: 'You are an analyst. Quote the document, never invent.' },
      {
        role: 'user',
        text: 'Document text:\nGlobex builds the world’s fastest logistics graph. Ship anywhere in 48 hours.',
        media: [
          { mime_type: 'image/png', bytes: 68, sha256: 'a1b2', file: 'media-0.png' },
          { mime_type: 'image/jpeg', bytes: 182_400, sha256: 'c3d4' },
        ],
      },
      {
        role: 'assistant',
        text: '',
        tool_calls: [{ id: 'toolu_01', name: 'fetch_page', arguments: '{"url":"https://globex.com/about"}' }],
      },
      { role: 'tool', text: '', responses: [{ id: 'toolu_01', name: 'fetch_page', data: '<h1>About Globex</h1><p>Since 1989…</p>' }] },
    ],
    options: { temperature: 0, max_tokens: 8192, response_format: 'json_schema' },
    output_schema: KEY_POINTS_SCHEMA,
    tool_calls: [
      { timestamp: daysAgo(0.01), tool: 'fetch_page', url: 'https://globex.com/about', outcome: 'ok', response: '<h1>About Globex</h1>', input: '{"url":"https://globex.com/about"}', duration_ms: 840 },
      { timestamp: daysAgo(0.009), tool: 'saveReportContext', url: null, outcome: 'success', response: '{"saved":true}', input: '{"main_point":"Ship anywhere in 48 hours"}', duration_ms: 102 },
      { timestamp: daysAgo(0.008), tool: 'checkOutline', url: null, outcome: 'error', response: 'IllegalStateException: no outline', input: '{}', duration_ms: 3 },
    ],
    output: '{"main_point":"Ship anywhere in 48 hours","key_points":["Fastest logistics graph","Since 1989"]}',
    native_usage: { prompt_token_count: 18204, candidates_token_count: 1022, cached_content_token_count: 12000 },
  },
  attempts: [
    make(readLlmRunAttemptSchema, {
      id: llmId(2),
      attempt: 1,
      status: 'failed',
      profile: 'sonnet-default',
      error: 'Read timed out after 120 s',
      durationMs: 120_000,
    }),
    make(readLlmRunAttemptSchema, { id: RATED_RUN_ID, attempt: 2, status: 'succeeded', profile: 'gemini-flash', durationMs: 9_340 }),
  ],
  ratings: [
    make(readLlmRunRatingSchema, {
      id: llmId(701),
      runId: RATED_RUN_ID,
      raterType: 'user',
      raterId: lea.id,
      rating: 'up',
      comment: null,
      createdAt: daysAgo(0.5),
      updatedAt: daysAgo(0.5),
    }),
    make(readLlmRunRatingSchema, {
      id: llmId(702),
      runId: RATED_RUN_ID,
      raterType: 'operator',
      raterId: USER_ID,
      rating: 'down',
      comment: 'Second key point is the founding year, not a point.',
      createdAt: daysAgo(0.2),
      updatedAt: daysAgo(0.2),
    }),
  ],
  ratingsUp: 1,
  ratingsDown: 1,
});

/** The timed-out first attempt of the same call. */
export const llmRunFailed: ReadLlmRun = run(2, {
  attempt: 1,
  invocationId: llmId(900),
  intent: 'extract_key_points',
  intentVersionId: llmId(311),
  intentVersion: 2,
  status: 'failed',
  error: 'Read timed out after 120 s',
  durationMs: 120_000,
  outputTokens: 0,
  costUsd: 0,
  agentRunId: AGENT_RUN_ID,
  agentStep: 'key_points',
  agentStepExecution: 1,
  payload: {
    messages: [{ role: 'system', text: 'You are an analyst. Quote the document, never invent.' }],
    options: { temperature: 0.3, max_tokens: 16000 },
    output_schema: KEY_POINTS_SCHEMA,
    tool_calls: [],
    output: null,
  },
  attempts: llmRunDetail.attempts,
  ratings: [],
});

export const llmRuns: ReadLlmRun[] = [
  llmRunDetail,
  llmRunFailed,
  run(3, { intent: 'chat_reply', structuredOutput: false, streaming: true, contextSource: 'http', inputTokens: 2_210, outputTokens: 388, costUsd: 0.0124, ratingsUp: 2 }),
  run(4, {
    organizationId: initech.id,
    organization: runOrganization(initech),
    userId: hugo.id,
    user: runUser(hugo),
    learningAllowed: false,
  }),
  run(5, { organizationId: null, organization: null, userId: null, user: null, contextSource: 'job:document_summary', costUsd: 0.0198 }),
  run(6, { status: 'cancelled', durationMs: 1_150, outputTokens: 0, costUsd: 0.0011 }),
  run(7, {
    intent: 'generate_illustration',
    modality: 'image',
    structuredOutput: false,
    profile: 'gemini-image',
    provider: 'openrouter',
    model: 'google/gemini-3-pro-image',
    inputTokens: null,
    outputTokens: null,
    costUsd: 0.039,
    costSource: 'provider',
    ratingsDown: 1,
  }),
];

// ── Agent runs ──────────────────────────────────────────────────────────────

const AGENT_STARTED_AT = daysAgo(0.02);

const step = (n: number, overrides: Partial<ReadLlmAgentRunStep>): ReadLlmAgentRunStep =>
  make(readLlmAgentRunStepSchema, {
    id: llmId(n),
    execution: 1,
    status: 'SUCCEEDED',
    durationMs: 12_400,
    usedIntents: [],
    usedPromptIds: [],
    ...overrides,
  });

export const llmAgentRunDetail: ReadLlmAgentRun = make(readLlmAgentRunSchema, {
  id: AGENT_RUN_ID,
  agent: 'research_report',
  status: 'succeeded',
  startedAt: AGENT_STARTED_AT,
  endedAt: minutesAfter(AGENT_STARTED_AT, 4),
  durationMs: 241_000,
  organizationId: globex.id,
  organization: runOrganization(globex),
  userId: lea.id,
  user: runUser(lea),
  jobId: llmId(950),
  contextSource: 'job:research_report',
  inputs: { document_url: 'https://globex.com/annual-report.pdf', language: 'en' },
  finalState: { report_id: llmId(960), sections_done: ['summary', 'key_points'], sources_found: 4 },
  steps: [
    step(801, {
      step: 'summary',
      endedAt: minutesAfter(AGENT_STARTED_AT, 1),
      usedIntents: ['summarize_document'],
      usedPromptIds: ['summary.system'],
      output: { title: 'Globex annual report', topic: 'Logistics' },
      inputKept: true,
      inputBytes: 48_213,
    }),
    step(802, {
      step: 'key_points',
      endedAt: minutesAfter(AGENT_STARTED_AT, 3),
      durationMs: 131_000,
      usedIntents: ['extract_key_points'],
      usedPromptIds: ['key_points.system'],
      output: { main_point: 'Ship anywhere in 48 hours' },
      inputKept: true,
      inputBytes: 2_406_118,
    }),
    step(803, {
      step: 'sources',
      status: 'FAILED',
      endedAt: minutesAfter(AGENT_STARTED_AT, 4),
      durationMs: 8_000,
      error: 'Search provider answered 429 Too Many Requests',
    }),
  ],
  llmRuns: [
    run(11, {
      createdAt: minutesAfter(AGENT_STARTED_AT, 0.2),
      agentRunId: AGENT_RUN_ID,
      agentStep: 'summary',
      agentStepExecution: 1,
    }),
    { ...llmRunFailed, createdAt: minutesAfter(AGENT_STARTED_AT, 1.1) },
    { ...llmRunDetail, createdAt: minutesAfter(AGENT_STARTED_AT, 3) },
    run(12, { createdAt: minutesAfter(AGENT_STARTED_AT, 3.9), agentRunId: AGENT_RUN_ID, agentStep: null, intent: 'chat_reply', costUsd: 0.002 }),
  ],
});

const agentRun = (n: number, overrides: Partial<ReadLlmAgentRun>): ReadLlmAgentRun =>
  make(readLlmAgentRunSchema, {
    id: `document_translation-${n}a9e`,
    agent: 'document_translation',
    status: 'succeeded',
    startedAt: daysAgo(n / 10),
    endedAt: minutesAfter(daysAgo(n / 10), 18),
    durationMs: 1_080_000,
    organizationId: initech.id,
    organization: runOrganization(initech),
    userId: hugo.id,
    user: runUser(hugo),
    ...overrides,
  });

// A research report as the timeline shows it: steps in parallel, a step that ran twice, a failed
// attempt followed by its fallback.
const TIMELINE_RUN_ID = 'research_report-9d41e7';
const TIMELINE_STARTED_AT = daysAgo(0.01);
const secondsAfter = (seconds: number) => new Date(new Date(TIMELINE_STARTED_AT).getTime() + seconds * 1000).toISOString();

const timelineStep = (n: number, name: string, startS: number, endS: number, overrides: Partial<ReadLlmAgentRunStep> = {}) =>
  step(n, {
    step: name,
    endedAt: secondsAfter(endS),
    durationMs: (endS - startS) * 1000,
    usedIntents: name === 'fetch_sources' ? [] : [name],
    output: { [name]: 'done' },
    ...overrides,
  });

const timelineCall = (n: number, stepName: string, startS: number, durationS: number, overrides: Partial<ReadLlmRun> = {}) =>
  run(n, {
    createdAt: secondsAfter(startS),
    durationMs: durationS * 1000,
    agentRunId: TIMELINE_RUN_ID,
    agentStep: stepName,
    agentStepExecution: 1,
    intent: stepName,
    contextSource: 'job:research_report',
    ...overrides,
  });

export const llmAgentRunTimeline: ReadLlmAgentRun = make(readLlmAgentRunSchema, {
  id: TIMELINE_RUN_ID,
  agent: 'research_report',
  status: 'succeeded',
  startedAt: TIMELINE_STARTED_AT,
  endedAt: secondsAfter(132),
  durationMs: 132_000,
  organizationId: acme.id,
  organization: runOrganization(acme),
  userId: lea.id,
  user: runUser(lea),
  jobId: llmId(1950),
  contextSource: 'job:research_report',
  inputs: { document_url: 'https://acme.io/whitepaper.pdf', language: 'en' },
  finalState: { report_id: llmId(1960), related_work_found: 6, confidence: 0.72 },
  steps: [
    timelineStep(1801, 'fetch_sources', 0, 14, { output: { sources_read: 9 } }),
    timelineStep(1802, 'summarize_overview', 14, 42),
    timelineStep(1803, 'extract_figures', 14, 55),
    timelineStep(1804, 'extract_entities', 14, 36),
    timelineStep(1805, 'extract_key_points', 14, 48),
    timelineStep(1806, 'check_citations', 14, 29),
    timelineStep(1807, 'draft_sections', 48, 71),
    timelineStep(1808, 'find_related_work', 71, 95),
    timelineStep(1809, 'find_related_work', 95, 118, { execution: 2 }),
    timelineStep(1810, 'score_confidence', 118, 132, { durationMs: 13_600 }),
  ],
  llmRuns: [
    timelineCall(1001, 'summarize_overview', 15, 26),
    timelineCall(1002, 'extract_figures', 15, 16, {
      status: 'failed',
      error: 'Read timed out after 16 s',
      attempt: 1,
      outputTokens: null,
      costUsd: null,
    }),
    timelineCall(1003, 'extract_figures', 31.5, 23, { attempt: 2, profile: 'haiku-fast', model: 'eu.anthropic.claude-haiku-4-5-20251001-v1:0' }),
    timelineCall(1004, 'extract_entities', 15, 20),
    timelineCall(1005, 'extract_key_points', 15, 32),
    timelineCall(1006, 'check_citations', 15, 13),
    timelineCall(1007, 'draft_sections', 49, 10, { intent: 'summarize_document' }),
    timelineCall(1008, 'draft_sections', 60, 10),
    timelineCall(1009, 'find_related_work', 72, 22),
    timelineCall(1010, 'find_related_work', 96, 21, { agentStepExecution: 2 }),
    timelineCall(1011, 'score_confidence', 119, 12),
  ],
});

export const llmAgentRuns: ReadLlmAgentRun[] = [
  llmAgentRunDetail,
  agentRun(1, { status: 'running', endedAt: null, durationMs: null }),
  agentRun(2, { status: 'failed', error: 'Translation budget exceeded' }),
  agentRun(3, { agent: 'research_report', id: 'research_report-3b1d0e', durationMs: 198_000 }),
  llmAgentRunTimeline,
];
