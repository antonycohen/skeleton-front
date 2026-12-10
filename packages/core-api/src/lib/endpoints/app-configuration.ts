import { ReadAppConfiguration } from '@skeleton/core-api-models';
import { ApiClient } from '../api-client/api-client';

export class AppConfigurationEndpoint {
  constructor(private client: ApiClient) {}

  /** The feature flags of the caller in a workspace, or in none (null). */
  async getAppConfiguration(workspaceId: string | null): Promise<ReadAppConfiguration> {
    return this.client.getById<ReadAppConfiguration>(
      '/api/v1/app-configuration',
      undefined,
      { workspaceId },
    );
  }
}
