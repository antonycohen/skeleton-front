import { http, HttpResponse, type HttpHandler } from 'msw';
import type { AdminEmailPreview } from '@skeleton/core-api-models';
import { api, json, problem, snakeKeys } from '../api';
import { adminEmailPreview, adminEmails } from '../../fixtures/admin-emails';

const corsHeaders = () => ({
  'Access-Control-Allow-Origin': window.location.origin,
  'Access-Control-Allow-Credentials': 'true',
});

/** A preview on the wire: snake_case, except its params, named as the templates read them (snakeKeys would rename them). */
const previewJson = (preview: AdminEmailPreview) =>
  HttpResponse.json(
    {
      ...snakeKeys<Record<string, unknown>>({ ...preview, params: {} }),
      params: preview.params,
    },
    { headers: corsHeaders() },
  );

/** Default handlers for every e-mail the backend sends (fixtures in ../../fixtures/admin-emails.ts). */
export const adminEmailsHandlers: HttpHandler[] = [
  http.get(api('/admin/emails'), () => json(adminEmails)),
  http.get(api('/admin/emails/:templateName/preview'), ({ params }) => {
    const preview = adminEmailPreview(String(params['templateName']));
    return preview ? previewJson(preview) : problem(404, 'No such e-mail');
  }),
];
