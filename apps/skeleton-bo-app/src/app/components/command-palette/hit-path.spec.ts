import { describe, expect, it } from 'vitest';
import type { ReadAdminSearchHit } from '@skeleton/core-api-models';
import { groupHits, isUuid, pathOfHit } from './hit-path';

const hit = (overrides: Partial<ReadAdminSearchHit>): ReadAdminSearchHit => ({ kind: 'workspace', id: 'x', ...overrides });

describe('pathOfHit', () => {
  it('opens each kind on its screen', () => {
    expect(pathOfHit(hit({ kind: 'workspace', id: 'o-1' }))).toBe('/workspaces/o-1');
    expect(pathOfHit(hit({ kind: 'user', id: 'u-1' }))).toBe('/users/u-1');
    expect(pathOfHit(hit({ kind: 'llm_run', id: 'r-1' }))).toBe('/llm/runs/r-1');
    expect(pathOfHit(hit({ kind: 'agent_run', id: 'ar-1' }))).toBe('/llm/agent-runs/ar-1');
  });

  it('opens a job through its LLM runs', () => {
    expect(pathOfHit(hit({ kind: 'job', id: 'j-1' }))).toBe('/llm/runs?job=j-1');
  });

  it('encodes the id', () => {
    expect(pathOfHit(hit({ kind: 'agent_run', id: 'a/b' }))).toBe('/llm/agent-runs/a%2Fb');
  });
});

describe('isUuid', () => {
  it('knows an id, pasted with spaces too', () => {
    expect(isUuid(' 1c057782-c0e8-4e5a-932f-08385e624232 ')).toBe(true);
    expect(isUuid('1c057782-c0e8-4e5a-932f')).toBe(false);
    expect(isUuid('acme')).toBe(false);
  });
});

describe('groupHits', () => {
  it('groups in the sidebar order, dropping empty kinds', () => {
    const groups = groupHits([hit({ kind: 'llm_run', id: 'r' }), hit({ kind: 'workspace', id: 'o' }), hit({ kind: 'llm_run', id: 'r2' })]);
    expect(groups.map((group) => [group.kind, group.hits.length])).toEqual([
      ['workspace', 1],
      ['llm_run', 2],
    ]);
  });
});
