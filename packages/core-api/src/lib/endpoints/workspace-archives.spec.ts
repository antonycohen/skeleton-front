import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, AxiosHeaders, AxiosInstance, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { useOAuthStore } from '@skeleton/core-store-oauth';

vi.mock('@skeleton/core-store-workspace', () => ({
  useWorkspaceStore: { getState: () => ({ workspaceId: null }) },
}));

const { ApiClient } = await import('../api-client/api-client');
const { ApiError } = await import('../api-client/api-error');
const { WorkspaceArchivesEndpoint } = await import('./workspace-archives');

const ORGANIZATION_ID = 'b7d1f3c2-0000-4000-8000-000000000001';
const ARCHIVE_ID = 'a0000000-0000-4000-8000-000000000001';

type Answer = { status: number; data: unknown };

/**
 * The real client (case conversion, errors) over a stubbed transport that answers a Blob, as the browser does for a
 * request made with `responseType: 'blob'`, for the file and for an error alike.
 */
const setup = (answer: Answer) => {
  const client = new ApiClient({ baseUrl: 'https://api.test' } as never);
  const calls: InternalAxiosRequestConfig[] = [];
  const axiosInstance = (client as unknown as { axiosInstance: AxiosInstance }).axiosInstance;
  axiosInstance.defaults.adapter = async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
    calls.push(config);
    const response: AxiosResponse = {
      data: answer.data,
      status: answer.status,
      statusText: '',
      headers: new AxiosHeaders({}),
      config,
    };
    if (answer.status >= 400) {
      throw new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, null, response);
    }
    return response;
  };
  return { endpoint: new WorkspaceArchivesEndpoint(client), calls };
};

/** An error body as the API sends it (snake_case JSON), arriving as a Blob. */
const jsonBlob = (body: Record<string, unknown>) => new Blob([JSON.stringify(body)], { type: 'application/json' });

const downloadError = async (answer: Answer) => {
  const { endpoint } = setup(answer);
  return endpoint.downloadArchive(ORGANIZATION_ID, ARCHIVE_ID).then(
    () => {
      throw new Error('expected a refusal');
    },
    (error: unknown) => error,
  );
};

beforeEach(() => {
  localStorage.clear();
  useOAuthStore.getState().setAuth({
    accessToken: 'unexpired',
    refreshToken: 'refresh-1',
    accessTokenExpirationDate: Date.now() + 60 * 60 * 1000,
  });
});

describe('WorkspaceArchivesEndpoint — download', () => {
  it('hands the zip over untouched, read as a file', async () => {
    const zip = new Blob([new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x7b, 0x22, 0x61, 0x5f, 0x62])], { type: 'application/zip' });
    const { endpoint, calls } = setup({ status: 200, data: zip });

    const file = await endpoint.downloadArchive(ORGANIZATION_ID, ARCHIVE_ID);

    expect(calls[0].responseType).toBe('blob');
    expect(calls[0].url).toBe(`/api/v1/organizations/${ORGANIZATION_ID}/archives/${ARCHIVE_ID}/_download`);
    expect(file).toBe(zip);
    expect(file.type).toBe('application/zip');
    expect(file.size).toBe(9);
  });

  it('reads an expired archive (410) from its status and its error code, though the body came as a Blob', async () => {
    const error = await downloadError({
      status: 410,
      data: jsonBlob({ error: 'The archive has expired', error_code: 5903 }),
    });

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ httpCode: 410, errorCode: 5903, error: 'The archive has expired' });
  });

  it('reads a refusal (403) and a missing storage (503) the same way', async () => {
    expect(await downloadError({ status: 403, data: jsonBlob({ error: 'Access Denied' }) })).toMatchObject({
      httpCode: 403,
    });
    expect(
      await downloadError({ status: 503, data: jsonBlob({ error: 'Workspace archives are not available', error_code: 5904 }) }),
    ).toMatchObject({ httpCode: 503, errorCode: 5904 });
  });

  it('re-cases a Blob error body with the client\'s own key function, as any other error', async () => {
    const error = await downloadError({
      status: 400,
      data: jsonBlob({ error: 'Invalid', error_code: 9, parameters_errors: { 'profile_image.image_url': ['is invalid'] } }),
    });

    // Dots kept, each part re-cased: the case middleware's rule, not another library's
    expect(error).toMatchObject({ errorCode: 9, parametersErrors: { 'profileImage.imageUrl': ['is invalid'] } });
  });

  it('keeps the status when the Blob body is not JSON', async () => {
    const error = await downloadError({ status: 503, data: new Blob(['<html>Bad gateway</html>'], { type: 'text/html' }) });

    expect(error).toMatchObject({ httpCode: 503, errorCode: 0 });
  });
});
