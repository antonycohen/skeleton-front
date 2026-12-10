import {
  ADMIN_EMAIL_OPAQUE_KEYS,
  AdminEmail,
  AdminEmailPreview,
} from '@skeleton/core-api-models';
import { ApiClient } from '../api-client/api-client';
import { ApiError } from '../api-client/api-error';
import { camelizeKeys, camelizeKeysExcept } from '../api-client/key-case';

const BASE = '/api/v1/admin/emails';

const parseOrKeep = (data: unknown): unknown => {
  if (typeof data !== 'string') {
    return data;
  }
  try {
    return JSON.parse(data);
  } catch {
    return data;
  }
};

/**
 * Back office (super admin): every e-mail the backend sends, and each one rendered with sample values.
 *
 * A preview bypasses the client's camel-casing of the whole body, as the LLM endpoints do:
 * its DTO keys are camel-cased here, its `params` (`ADMIN_EMAIL_OPAQUE_KEYS`) kept as the backend
 * sends them, named as the templates read them.
 */
export class AdminEmailsEndpoint {
  constructor(private client: ApiClient) {}

  private async getRaw<T>(endpoint: string): Promise<T> {
    const response = await this.client.request<string>(endpoint, {
      method: 'GET',
      responseType: 'text',
      // Replaces the instance's transforms, the camel-casing included; parsed below instead. An error
      // body is parsed here, so that the client's ApiError still carries the API's message.
      transformResponse: [
        (data, _headers, status) =>
          status !== undefined && status >= 400
            ? camelizeKeys(parseOrKeep(data))
            : data,
      ],
    });
    let body: unknown = null;
    try {
      body = response.data ? JSON.parse(response.data) : null;
    } catch {
      // A 2xx that is not JSON (a proxy's or a login page's HTML): an error the pages can show.
      throw new ApiError({
        httpCode: 502,
        errorCode: 0,
        statusCode: 502,
        error: 'The API answered with something that is not JSON',
        parametersErrors: {},
      });
    }
    return camelizeKeysExcept<T>(body, ADMIN_EMAIL_OPAQUE_KEYS);
  }

  /** Every e-mail, ordered by category (account, workspace, security), then as the backend declares them. */
  async getAdminEmails(): Promise<AdminEmail[]> {
    const emails = await this.client.getById<AdminEmail[] | null>(BASE);
    return emails ?? [];
  }

  /**
   * The e-mail rendered with sample values (nothing is sent): its subject, preview text and HTML,
   * from Brevo or the repository's source. The name goes into the path encoded: one taken from a link
   * (`/emails/:templateName`) must not be able to point the operator's request at another endpoint.
   * 404 for an unknown template.
   */
  async getAdminEmailPreview(templateName: string): Promise<AdminEmailPreview> {
    return this.getRaw<AdminEmailPreview>(
      `${BASE}/${encodeURIComponent(templateName)}/preview`,
    );
  }
}
