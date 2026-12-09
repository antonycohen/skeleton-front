import { ApiError } from '../../api';

/**
 * A refusal (403: not allowed; 404: none, as a deletion that was never due) is an answer, not asked again. Any other
 * failure says nothing, and is retried.
 */
export const isWorkspaceArchiveAnswer = (error: unknown) =>
  error instanceof ApiError && [403, 404].includes(error.httpCode);
