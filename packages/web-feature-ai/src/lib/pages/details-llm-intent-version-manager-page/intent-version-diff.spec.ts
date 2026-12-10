import { describe, expect, it } from 'vitest';
import { definitionChanges, formatChangePath, intentPrompts, wholeProfileChange } from './intent-version-diff';

const v1 = {
  name: 'summarize_document',
  description: 'Summarizes a document.',
  inputs: ['document', 'language'],
  system_prompts: { 'summary/system': 'You summarize documents.', 'summary/old': 'Gone soon.' },
  user_prompts: { 'summary/user': 'Document: {document}' },
  code_prompts: {},
  profiles: [
    { priority: 0, profile: 'sonnet', effort: 'low', config: { temperature: 0.3 } },
    { priority: 1, profile: 'gemini', effort: null, config: { temperature: 0 } },
  ],
};

const v2 = {
  ...v1,
  description: 'Summarizes a document and lists its key points.',
  inputs: ['document', 'reader', 'language'],
  system_prompts: { 'summary/system': 'You summarize documents. Never invent a figure.' },
  user_prompts: { 'summary/user': 'Document: {document}', 'summary/extra': 'Reader: {reader}' },
  profiles: [
    { priority: 0, profile: 'sonnet', effort: 'medium', config: { temperature: 0.3, max_tokens: 16000 } },
    { priority: 1, profile: 'gemini', effort: null, config: { temperature: 0 } },
  ],
};

describe('intentPrompts', () => {
  it('lists every prompt with its text, and no status without a version to compare with', () => {
    expect(intentPrompts(v1)).toEqual([
      { kind: 'system', id: 'summary/system', text: 'You summarize documents.', previousText: null, status: undefined },
      { kind: 'system', id: 'summary/old', text: 'Gone soon.', previousText: null, status: undefined },
      { kind: 'user', id: 'summary/user', text: 'Document: {document}', previousText: null, status: undefined },
    ]);
  });

  it('tells, against the previous version, which prompts changed, came or went', () => {
    expect(intentPrompts(v2, v1).map((prompt) => [prompt.kind, prompt.id, prompt.status])).toEqual([
      ['system', 'summary/system', 'changed'],
      ['system', 'summary/old', 'removed'],
      ['user', 'summary/user', 'unchanged'],
      ['user', 'summary/extra', 'added'],
    ]);
    expect(intentPrompts(v2, v1)[1]).toMatchObject({ text: null, previousText: 'Gone soon.' });
  });
});

describe('definitionChanges', () => {
  it('lists the values that differ, prompts aside, an input as one addition', () => {
    expect(definitionChanges(v1, v2)).toEqual([
      { path: ['description'], before: 'Summarizes a document.', after: 'Summarizes a document and lists its key points.' },
      { path: ['inputs'], after: 'reader' },
      { path: ['profiles', 0, 'effort'], before: 'low', after: 'medium' },
      { path: ['profiles', 0, 'config', 'max_tokens'], after: 16000 },
    ]);
  });

  it('reports a fallback that came or went as one change, whole', () => {
    const gemini = v1.profiles[1];
    const three = { ...v1, profiles: [...v1.profiles, { ...gemini, priority: 2, profile: 'haiku' }] };
    const added = definitionChanges(v1, three);
    expect(added).toEqual([{ path: ['profiles', 2], after: three.profiles[2] }]);
    expect(wholeProfileChange(added[0])).toEqual({ label: 'fallback 2', added: true, entry: three.profiles[2] });

    const removed = definitionChanges(v1, { ...v1, profiles: [v1.profiles[0]] });
    expect(removed).toEqual([{ path: ['profiles', 1], before: gemini }]);
    expect(wholeProfileChange(removed[0])).toMatchObject({ label: 'fallback 1', added: false });
    expect(wholeProfileChange({ path: ['profiles', 0, 'effort'], before: 'low', after: 'medium' })).toBeNull();
  });

  it('reports an added setting as itself, not its whole object', () => {
    expect(definitionChanges({ config: {} }, { config: { temperature: 0 } })).toEqual([
      { path: ['config', 'temperature'], after: 0 },
    ]);
  });

  it('finds nothing between a definition and itself', () => {
    expect(definitionChanges(v1, structuredClone(v1))).toEqual([]);
  });

  it('sees a value that became empty, and a key that went', () => {
    const emptied: Record<string, unknown> = { ...v1, inputs: [] };
    delete emptied['description'];
    expect(definitionChanges(v1, emptied)).toEqual([
      { path: ['inputs'], before: 'document' },
      { path: ['inputs'], before: 'language' },
      { path: ['description'], before: 'Summarizes a document.' },
    ]);
  });
});

describe('formatChangePath', () => {
  it('names the profiles of the chain by their role', () => {
    expect(formatChangePath(['profiles', 0, 'config', 'temperature'])).toBe('profiles › baseline › config › temperature');
    expect(formatChangePath(['profiles', 2, 'effort'])).toBe('profiles › fallback 2 › effort');
    expect(formatChangePath(['output_schema', 'required', 1])).toBe('output_schema › required › 1');
  });
});

describe('prompts a profile sends instead', () => {
  const withReplacement = (text: string, template = 'summary/system-gemini') => ({
    ...v1,
    profiles: [
      v1.profiles[0],
      { ...v1.profiles[1], prompt_replacements: { 'summary/system': { template, text } } },
    ],
  });

  it('are listed after the intent\'s templates, with the profile and the template they replace', () => {
    const prompts = intentPrompts(withReplacement('Short, Gemini.'));
    expect(prompts[prompts.length - 1]).toEqual({
      kind: 'replacement',
      id: 'summary/system-gemini',
      replaces: { profile: 'fallback 1 (gemini)', template: 'summary/system' },
      text: 'Short, Gemini.',
      previousText: null,
      status: undefined,
    });
  });

  it('are compared with the previous version by profile and replaced template', () => {
    const replacement = (definition: object, previous: object) =>
      intentPrompts(definition as Record<string, unknown>, previous as Record<string, unknown>).filter(
        (prompt) => prompt.kind === 'replacement',
      );

    expect(replacement(withReplacement('Shorter.'), withReplacement('Short.'))[0]).toMatchObject({
      status: 'changed',
      previousText: 'Short.',
    });
    expect(replacement(withReplacement('Short.'), v1)[0].status).toBe('added');
    expect(replacement(v1, withReplacement('Short.'))[0]).toMatchObject({ status: 'removed', text: null });
  });

  it('show in the changes as which template replaces which, their text left to the prompts', () => {
    expect(definitionChanges(withReplacement('Short.'), withReplacement('Shorter.'))).toEqual([]);
    expect(definitionChanges(withReplacement('Short.'), withReplacement('Short.', 'summary/system-kimi'))).toEqual([
      {
        path: ['profiles', 1, 'prompt_replacements', 'summary/system', 'template'],
        before: 'summary/system-gemini',
        after: 'summary/system-kimi',
      },
    ]);
    expect(definitionChanges(v1, withReplacement('Short.'))).toEqual([
      { path: ['profiles', 1, 'prompt_replacements'], after: { 'summary/system': { template: 'summary/system-gemini' } } },
    ]);
  });
});
