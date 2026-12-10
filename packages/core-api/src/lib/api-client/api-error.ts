import { ApiError as ApiErrorType } from '@skeleton/core-api-models';
import { AxiosResponse } from 'axios';
import { camelizeKeys } from './key-case';

type BaseApiError = {
  httpCode: number;
  errorCode: number;
  statusCode: number;
  error: string;
  parametersErrors: {
    [key: string]: string[];
  };
};

/** A parsed JSON object: neither an array, nor the Blob or the bytes of an answer read another way. */
const isJsonObject = (value: unknown): value is Record<string, unknown> =>
  Object.prototype.toString.call(value) === '[object Object]';

const readBlobText = (blob: Blob): Promise<string> =>
  typeof blob.text === 'function'
    ? blob.text()
    : new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(reader.error);
        reader.readAsText(blob);
      });

/**
 * The body of an error answered to a request that expected a file (`responseType: 'blob'`): axios hands it over as
 * a Blob, untouched by the case conversion. Read and parsed as the JSON error it is, keys re-cased with the client's
 * own key function (`toCamelKey`, the case middleware's), so it has the shape of any other error; anything else (not
 * JSON, unreadable) gives nothing, and the status alone describes the error.
 */
const readBlobError = async (blob: Blob): Promise<Record<string, unknown>> => {
  try {
    const parsed: unknown = JSON.parse(await readBlobText(blob));
    return isJsonObject(parsed) ? camelizeKeys<Record<string, unknown>>(parsed) : {};
  } catch {
    return {};
  }
};

export class ApiError extends Error implements ApiErrorType {
  httpCode: number;
  errorCode: number;
  statusCode: number;
  error: string;
  parametersErrors: { [key: string]: string[] };

  constructor(errorData: BaseApiError) {
    super(errorData.error);
    this.name = 'ApiError';
    this.error = errorData.error;
    this.httpCode = errorData.httpCode || errorData.statusCode;
    this.errorCode = errorData.errorCode;
    this.statusCode = errorData.statusCode;
    this.parametersErrors = errorData.parametersErrors || {};
  }

  static async fromAxiosResponse(response: AxiosResponse): Promise<ApiError> {
    try {
      const errorData =
        typeof Blob !== 'undefined' && response.data instanceof Blob ? await readBlobError(response.data) : response.data;

      return new ApiError({
        httpCode: response.status,
        errorCode: errorData.errorCode || errorData.code || 0,
        statusCode: errorData.statusCode || response.status,
        error: errorData.error || errorData.message || response.statusText || 'Unknown error',
        parametersErrors: errorData.parametersErrors || {},
      });
    } catch {
      return new ApiError({
        httpCode: response.status,
        errorCode: 0,
        statusCode: response.status,
        error: response.statusText || 'Unknown error',
        parametersErrors: {},
      });
    }
  }
}
