import { Organization } from '@skeleton/core-api-models';
import { ApiError } from '../../api';
import { FieldQuery } from '../../types';
import { useGetOrganizationById } from './use-get-organization-by-id';

/**
 * The one field list `terms` is read with, everywhere (the prompt, the notice, the back office): one
 * cache entry per workspace, which the acceptance and the exemption
 * update in place. Its values are null, not undefined: a query key's hash drops undefined values.
 */
export const ORGANIZATION_TERMS_FIELDS: FieldQuery<Organization> = { id: null, terms: null };

/** The cache key of {@link useGetOrganizationTerms}, the one `useGetOrganizationById` gives it. */
export const organizationTermsQueryKey = (organizationId: string) =>
  ['organization', organizationId, ORGANIZATION_TERMS_FIELDS] as const;

/**
 * The back office's list: the state, plus the 50 latest acceptances and the exemption's details, which
 * the API reads only when they are named (and gives back-office staff only).
 */
export const ORGANIZATION_TERMS_DETAILS_FIELDS: FieldQuery<Organization> = {
  id: null,
  terms: { fields: { acceptances: null, exemption: null } },
};

/** The cache key of {@link useGetOrganizationTermsDetails}. */
export const organizationTermsDetailsQueryKey = (organizationId: string) =>
  ['organization', organizationId, ORGANIZATION_TERMS_DETAILS_FIELDS] as const;

/**
 * Unlike the apps' default (never stale), read again when the window comes back after a while: a tab
 * left open sees a new version of the documents, and a member's notice goes once an admin accepted.
 */
const TERMS_STALE_TIME_MS = 10 * 60 * 1000;

/**
 * An answer, not asked again: the 400 of a backend without the field, or a refusal (403, 404). Any
 * other failure says nothing, and is asked again.
 */
const isAnswer = (error: unknown) =>
  error instanceof ApiError && [400, 403, 404].includes(error.httpCode);

/**
 * Where the workspace stands with the Terms of Service, the DPA and the Privacy Policy: accepted or
 * not, the current documents with their versions and pages, whether staff hid the prompt, whether the
 * connected user may accept. In a GET of its own, as the pricing model: a backend without the field
 * answers a GET asking for it with a 400, which must cost the prompt only, never the workspace.
 */
export const useGetOrganizationTerms = (
  organizationId: string | null | undefined,
  options?: { enabled?: boolean },
) =>
  useGetOrganizationById(
    { id: organizationId ?? '', fields: ORGANIZATION_TERMS_FIELDS },
    {
      enabled: !!organizationId && (options?.enabled ?? true),
      staleTime: TERMS_STALE_TIME_MS,
      retry: (failureCount, error) => !isAnswer(error) && failureCount < 3,
    },
  );

/**
 * {@link useGetOrganizationTerms} with the history and the exemption's details: the back office's. Read again after
 * the same short while, so a session open in the back office sees the acceptances made since.
 */
export const useGetOrganizationTermsDetails = (organizationId: string | null | undefined) =>
  useGetOrganizationById(
    { id: organizationId ?? '', fields: ORGANIZATION_TERMS_DETAILS_FIELDS },
    {
      enabled: !!organizationId,
      staleTime: TERMS_STALE_TIME_MS,
      retry: (failureCount, error) => !isAnswer(error) && failureCount < 3,
    },
  );
