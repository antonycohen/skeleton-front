import { ReadWorkspaceArchive, ReadWorkspaceDeletionProcess } from '@skeleton/core-api-models';
import { ApiClient } from '../api-client/api-client';
import { ApiCollectionResponse, FieldQuery } from '../types';
import { serializeFieldsQuery } from '../utils/serialize-fields-query';

/** What the back office's Archive card reads of each archive. */
export const WORKSPACE_ARCHIVE_FIELDS: FieldQuery<ReadWorkspaceArchive> = {
  id: null,
  status: null,
  step: null,
  steps: null,
  requestedAt: null,
  startedAt: null,
  finishedAt: null,
  runningUntil: null,
  expiresAt: null,
  fileDeletedAt: null,
  fileSize: null,
  downloadCount: null,
  lastDownloadedAt: null,
  errorCode: null,
};

/**
 * A workspace's archives (`/api/v1/organizations/{id}/archives`): a zip of every module's data, asked for, followed
 * and downloaded until it expires (7 days). Back-office staff use it (each request and download is
 * audited); a workspace admin may through the API, the app has no screen for it; anyone else gets 403. The deletion
 * process of a workspace is staff's, read-only (`/api/v1/admin/organizations/{id}/deletion-process`).
 */
export class WorkspaceArchivesEndpoint {
  constructor(private client: ApiClient) {}

  /** A new archive, or the one being produced (one at a time per workspace). */
  async requestArchive(organizationId: string): Promise<ReadWorkspaceArchive> {
    return this.client.post<ReadWorkspaceArchive>(`/api/v1/organizations/${organizationId}/archives`, undefined, {
      params: { fields: serializeFieldsQuery(WORKSPACE_ARCHIVE_FIELDS) },
    });
  }

  async listArchives(organizationId: string, limit = 10): Promise<ApiCollectionResponse<ReadWorkspaceArchive>> {
    return this.client.getCollection<ReadWorkspaceArchive>(
      `/api/v1/organizations/${organizationId}/archives`,
      WORKSPACE_ARCHIVE_FIELDS,
      { limit, offset: 0 },
    );
  }

  /**
   * The zip, as a file to save. Read as a Blob, which the case conversion leaves untouched; an error answered to it
   * arrives as a Blob too, and `ApiError` reads it as JSON, so its status and error code (5903 expired, 5904 no
   * storage) come through as for any other call.
   */
  async downloadArchive(organizationId: string, archiveId: string): Promise<Blob> {
    const response = await this.client.request<Blob>(
      `/api/v1/organizations/${organizationId}/archives/${archiveId}/_download`,
      { method: 'GET', responseType: 'blob' },
    );
    return response.data;
  }

  /** Back office: the workspace's latest deletion process. 404 when its deletion was never due. */
  async getDeletionProcess(organizationId: string): Promise<ReadWorkspaceDeletionProcess> {
    return this.client.getById<ReadWorkspaceDeletionProcess>(
      `/api/v1/admin/organizations/${organizationId}/deletion-process`,
      {
        id: null, organizationId: null, status: null, step: null, steps: null, attempts: null, requestedAt: null,
        startedAt: null, heartbeatAt: null, finishedAt: null, updatedAt: null, errorCode: null, errorMessage: null,
        log: null,
      },
    );
  }
}
