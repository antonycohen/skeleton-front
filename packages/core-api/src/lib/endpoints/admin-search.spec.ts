import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../api-client/api-client';
import { AdminSearchEndpoint } from './admin-search';

const client = {
  request: vi.fn(),
};

const endpoint = new AdminSearchEndpoint(client as unknown as ApiClient);

beforeEach(() => vi.clearAllMocks());

describe('AdminSearchEndpoint', () => {
  it('sends the text, and the limit only when given', async () => {
    client.request.mockResolvedValue({ data: { exactId: false, hits: [] } });

    await endpoint.search('acme');
    await endpoint.search('acme', 3);

    expect(client.request).toHaveBeenNthCalledWith(1, '/api/v1/admin/search', { method: 'GET', params: { q: 'acme' } });
    expect(client.request).toHaveBeenNthCalledWith(2, '/api/v1/admin/search', { method: 'GET', params: { q: 'acme', limit: 3 } });
  });
});
