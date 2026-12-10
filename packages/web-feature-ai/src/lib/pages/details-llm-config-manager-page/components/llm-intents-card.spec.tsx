import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ReadLlmConfigIntent } from '@skeleton/core-api-models';
import { LlmIntentsCard } from './llm-intents-card';

const V3 = '00000000-0000-4000-8000-000000000003';
const V4 = '00000000-0000-4000-8000-000000000004';

const intent = (overrides: Partial<ReadLlmConfigIntent>): ReadLlmConfigIntent => ({
  name: 'summarize_document',
  modality: 'text',
  description: null,
  structuredOutput: true,
  outputType: null,
  inputs: [],
  outputSchema: null,
  systemPrompts: {},
  userPrompts: {},
  codePrompts: {},
  configured: true,
  baseline: { profile: 'sonnet-default', effort: null, provider: 'bedrock', model: 'sonnet', promptReplacements: {} },
  executionProfiles: [],
  currentVersionId: V4,
  currentVersion: 4,
  latestVersionId: V4,
  latestVersion: 4,
  ...overrides,
});

const renderCard = (intents: ReadLlmConfigIntent[]) =>
  render(
    <MemoryRouter>
      <LlmIntentsCard intents={intents} />
    </MemoryRouter>,
  );

describe('LlmIntentsCard', () => {
  it('links the version that runs, with no warning when it is the latest', () => {
    renderCard([intent({})]);

    expect(screen.getByRole('link', { name: 'v4' }).getAttribute('href')).toBe(`/llm/intents/${V4}`);
    expect(screen.queryByText(/Not the latest/)).toBeNull();
  });

  it('warns when a reverted change makes an older version run, and links the latest', () => {
    renderCard([intent({ currentVersionId: V3, currentVersion: 3 })]);

    expect(screen.getByRole('link', { name: 'v3' }).getAttribute('href')).toBe(`/llm/intents/${V3}`);
    const warning = screen.getByRole('link', { name: /Not the latest \(v4\)/ });
    expect(warning.getAttribute('href')).toBe(`/llm/intents/${V4}`);
    expect(warning.getAttribute('title')).toContain('a change was reverted');
  });
});
