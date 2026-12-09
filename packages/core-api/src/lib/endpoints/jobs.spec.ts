import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../api-client/api-client';
import { JobsEndpoint } from './jobs';

const client = {
  getCollection: vi.fn(),
};

const endpoint = new JobsEndpoint(client as unknown as ApiClient);

beforeEach(() => vi.clearAllMocks());

describe('JobsEndpoint', () => {
  it('sends the static params (a parent’s jobs) along with the filters', async () => {
    client.getCollection.mockResolvedValue({ data: [], pagination: { count: 0, offset: 0, limit: 25 } });

    await endpoint.getJobs({
      staticParams: { parentId: 'parent-1' },
      filters: { name: 'export_data' },
      offset: 0,
      limit: 25,
    });

    expect(client.getCollection).toHaveBeenCalledWith('/api/v1/jobs', undefined, {
      offset: 0,
      limit: 25,
      parentId: 'parent-1',
      name: 'export_data',
      sort: undefined,
    });
  });
});
