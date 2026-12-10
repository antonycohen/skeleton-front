import { describe, expect, it } from 'vitest';
import { readAdminSearchResultSchema } from './models';

describe('readAdminSearchResultSchema', () => {
  it('reads a hit with its workspace, and one without', () => {
    const result = readAdminSearchResultSchema.parse({
      exactId: false,
      hits: [
        { kind: 'llm_run', id: 'r-1', title: 'summarize', subtitle: 'claude-sonnet', organizationId: 'o-1', organizationName: 'Acme' },
        { kind: 'user', id: 'u-1', title: 'Ada Lovelace', subtitle: 'ada@acme.com' },
      ],
    });
    expect(result.hits.map((hit) => hit.kind)).toEqual(['llm_run', 'user']);
  });

  it('refuses a kind it does not know', () => {
    expect(() => readAdminSearchResultSchema.parse({ exactId: true, hits: [{ kind: 'invoice', id: 'i-1' }] })).toThrow();
  });
});
