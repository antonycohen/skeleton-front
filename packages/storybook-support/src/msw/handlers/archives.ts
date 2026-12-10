import { delay, http, type HttpHandler } from 'msw';
import type { ReadWorkspaceArchive, ReadWorkspaceDeletionProcess } from '@skeleton/core-api-models';
import { workspaceArchives } from '../../fixtures/archives';
import { api, collection, json, problem } from '../api';

const ARCHIVES = '/organizations/:organizationId/archives';
const DELETION_PROCESS = '/admin/organizations/:organizationId/deletion-process';

/**
 * The back office's Archive card answered with these archives (newest first); `'loading'` never answers, a number
 * answers that status. Requesting one answers the running fixture, or `requestStatus` (503: no archive storage on
 * the environment). For a story's `parameters.msw`.
 */
export const workspaceArchivesHandler = (
  archives: ReadWorkspaceArchive[] | 'loading' | number,
  requestStatus?: number,
): HttpHandler[] => [
  http.get(api(ARCHIVES), async ({ request }) => {
    if (archives === 'loading') await delay('infinite');
    if (typeof archives === 'number') return problem(archives);
    return collection(archives as ReadWorkspaceArchive[], request);
  }),
  http.post(api(ARCHIVES), () => {
    if (requestStatus === 503) {
      // As the API answers when no archive storage is configured: its error code says so, not the status alone
      return json({ error: 'Workspace archives are not available', errorCode: 5904 }, { status: 503 });
    }
    return requestStatus ? problem(requestStatus, 'Request failed') : json(workspaceArchives.running);
  }),
];

/** The back office's deletion card: this process, `404` when none (never due), `'loading'` never answers. */
export const workspaceDeletionProcessHandler = (process: ReadWorkspaceDeletionProcess | 'loading' | number): HttpHandler =>
  http.get(api(DELETION_PROCESS), async ({ params }) => {
    if (process === 'loading') await delay('infinite');
    if (typeof process === 'number') return problem(process, 'No deletion process');
    return json({ ...(process as ReadWorkspaceDeletionProcess), organizationId: params['organizationId'] });
  });

/** Default handlers: one ready archive, and no deletion process (the workspace's deletion was never due). */
export const archivesHandlers: HttpHandler[] = [
  http.get(api(ARCHIVES), ({ request }) => collection([workspaceArchives.ready], request)),
  http.post(api(ARCHIVES), () => json(workspaceArchives.running)),
  http.get(api(`${ARCHIVES}/:archiveId/_download`), () =>
    new Response(new Blob(['PK'], { type: 'application/zip' }), {
      headers: {
        'Content-Type': 'application/zip',
        'Access-Control-Allow-Origin': window.location.origin,
        'Access-Control-Allow-Credentials': 'true',
      },
    }),
  ),
  http.get(api(DELETION_PROCESS), () => problem(404, 'No deletion process')),
];
