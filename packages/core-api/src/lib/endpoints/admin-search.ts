import { ReadAdminSearchResult } from '@skeleton/core-api-models';
import { ApiClient } from '../api-client/api-client';

/**
 * The back office's search, super admins only: workspaces and users by name, any record (workspace,
 * user, job, LLM run, agent run) by its id.
 */
export class AdminSearchEndpoint {
  constructor(private client: ApiClient) {}

  /** `limit`: the most hits per kind (backend default 5, at most 10). */
  async search(q: string, limit?: number): Promise<ReadAdminSearchResult> {
    const { data } = await this.client.request<ReadAdminSearchResult>('/api/v1/admin/search', {
      method: 'GET',
      params: limit === undefined ? { q } : { q, limit },
    });
    return data;
  }
}
