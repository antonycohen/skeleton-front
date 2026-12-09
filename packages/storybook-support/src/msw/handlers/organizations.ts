import { delay, http, HttpResponse, type HttpHandler } from 'msw';
import type { ReadOrganizationTerms } from '@skeleton/core-api-models';
import { api, collection, json } from '../api';
import {
  BACK_OFFICE_ORGANIZATION_ID,
  backOfficeOrganization,
  backOfficeOrganizationMembers,
  backOfficeOrganizations,
  backOfficeSsoConnection,
  backOfficeSsoDomains,
  organizationMembers,
  scimGroupMappings,
  scimSettingsOff,
  scimSettingsOn,
  scimTokens,
  serviceAccountPermissionCatalog,
  serviceAccounts,
  ssoCertificates,
  ssoDomains,
  ssoOidcConnection,
  userOrganizations,
} from '../../fixtures/organizations';
import { daysFromNow } from '../../fixtures/make';

const isBackOffice = (params: Record<string, unknown>) => params['organizationId'] === BACK_OFFICE_ORGANIZATION_ID;

/** A 204, with the CORS headers the client needs to read it. */
const noContent = () =>
  new HttpResponse(null, {
    status: 204,
    headers: { 'Access-Control-Allow-Origin': window.location.origin, 'Access-Control-Allow-Credentials': 'true' },
  });

const matches = (value: unknown, term: string) => String(value ?? '').toLowerCase().includes(term.toLowerCase());

/**
 * `GET /organizations/:id?fields=id,terms…` (the terms prompt, the non-member notice, the back-office card) answered with these terms, any workspace; every other read of the organization
 * is left to the default handlers. For a story's `parameters.msw`; `'loading'` never answers.
 */
export const organizationTermsHandler = (terms: ReadOrganizationTerms | 'loading'): HttpHandler =>
  http.get(api('/organizations/:organizationId'), async ({ request, params }) => {
    const fields = new URL(request.url).searchParams.get('fields') ?? '';
    if (!/(^|,)terms\b/.test(fields)) return undefined;
    if (terms === 'loading') await delay('infinite');
    return json({ id: params['organizationId'], terms });
  });

/** Default handlers for the organizations domain (fixtures in ../../fixtures/organizations.ts). */
export const organizationsHandlers: HttpHandler[] = [
  // Back office: every customer workspace, searchable by name or domain.
  http.get(api('/organizations'), ({ request }) => {
    const term = new URL(request.url).searchParams.get('term');
    const items = term ? backOfficeOrganizations.filter((o) => matches(o.name, term) || matches(o.domain, term)) : backOfficeOrganizations;
    return collection(items, request);
  }),

  // The open workspace is answered by the session handlers; these are the others (back office, Workspaces list).
  http.get(api('/organizations/:organizationId'), ({ params }) => {
    if (isBackOffice(params)) return json(backOfficeOrganization);
    const known = [...userOrganizations, ...backOfficeOrganizations].find((o) => o.id === params['organizationId']);
    return known ? json(known) : undefined;
  }),

  http.get(api('/organizations/:organizationId/members'), ({ request, params }) => {
    const search = new URL(request.url).searchParams;
    const term = search.get('term');
    // Facets travel as `status[]=INVITED` (axios' array format), or comma-separated.
    const facet = (name: string) => [...search.getAll(name), ...search.getAll(`${name}[]`)].flatMap((v) => v.split(','));
    const roles = facet('role');
    const statuses = facet('status').map((s) => s.toLowerCase());
    const items = (isBackOffice(params) ? backOfficeOrganizationMembers : organizationMembers).filter(
      (m) =>
        (!term || matches(`${m.firstName ?? ''} ${m.lastName ?? ''} ${m.email}`, term)) &&
        (roles.length === 0 || roles.includes(m.role as string)) &&
        (statuses.length === 0 || statuses.includes(m.status as string)),
    );
    return collection(items, request);
  }),

  // Service accounts.
  http.get(api('/organizations/:organizationId/service-accounts/permission-catalog'), () =>
    json(serviceAccountPermissionCatalog),
  ),
  http.get(api('/organizations/:organizationId/service-accounts'), ({ request }) => collection(serviceAccounts, request)),

  // Single sign-on: an OIDC connection on the open workspace, an enforced SAML one in the back office.
  http.get(api('/organizations/:organizationId/sso-connection'), ({ params }) =>
    json(isBackOffice(params) ? backOfficeSsoConnection : ssoOidcConnection),
  ),
  http.get(api('/organizations/:organizationId/sso-connection/certificates'), ({ request }) =>
    collection(ssoCertificates, request),
  ),
  http.post(api('/organizations/:organizationId/sso-connection/test'), () =>
    json({ url: 'https://auth.example.com/sso/test/7f3c2a', expiresAt: daysFromNow(0) }),
  ),
  http.get(api('/organizations/:organizationId/sso-domains'), ({ request, params }) =>
    collection(isBackOffice(params) ? backOfficeSsoDomains : ssoDomains, request),
  ),

  // SCIM provisioning: off on the open workspace (a story switches it on), on in the back office.
  http.get(api('/organizations/:organizationId/scim'), ({ params }) =>
    json(isBackOffice(params) ? scimSettingsOn : scimSettingsOff),
  ),
  http.post(api('/organizations/:organizationId/scim/enablement'), () => json(scimSettingsOn)),
  http.delete(api('/organizations/:organizationId/scim/enablement'), () => json(scimSettingsOff)),
  http.get(api('/organizations/:organizationId/scim/tokens'), ({ request, params }) =>
    collection(isBackOffice(params) ? scimTokens : [], request),
  ),
  // The creation answer is the only one carrying the token's value.
  http.post(api('/organizations/:organizationId/scim/tokens'), () =>
    json(
      {
        ...scimTokens[1],
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        lastUsedAt: null,
        lastUsedIp: null,
        token: 'skeleton_scim_3f9a1c7e2b8d4f60a5e1c9b7d2f4a8e6',
      },
      { status: 201 },
    ),
  ),
  http.delete(api('/organizations/:organizationId/scim/tokens/:tokenId'), () => noContent()),
  http.get(api('/organizations/:organizationId/scim/group-mappings'), () => json(scimGroupMappings)),
  http.put(api('/organizations/:organizationId/scim/group-mappings/:groupId'), async ({ request, params }) => {
    const body = (await request.json()) as { role?: string };
    const group = scimGroupMappings.find((g) => g.groupId === params['groupId']);
    return json({ ...group, role: body.role ?? null });
  }),
  http.delete(api('/organizations/:organizationId/scim/group-mappings/:groupId'), () => noContent()),
];
