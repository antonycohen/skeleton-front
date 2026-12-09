import {
  useMutation,
  UseMutationOptions,
  useQueryClient,
} from '@tanstack/react-query';
import { Organization, TermsDocumentVersion } from '@skeleton/core-api-models';
import { ApiError, skeletonApi } from '../../api';
import {
  ORGANIZATION_TERMS_FIELDS,
  organizationTermsQueryKey,
} from './use-get-organization-terms';

export type AcceptOrganizationTermsParams = {
  organizationId: string;
  /** The documents the admin was shown, as `terms.documents` gave them. */
  documents: TermsDocumentVersion[];
};

export const acceptOrganizationTerms = async (
  params: AcceptOrganizationTermsParams,
): Promise<Organization> =>
  skeletonApi.organizations.acceptTerms(
    params.organizationId,
    {
      documents: params.documents.map(({ document, version }) => ({ document, version })),
    },
    ORGANIZATION_TERMS_FIELDS,
  );

/**
 * Accepts the terms for a workspace (an accepted admin of it; 403 otherwise). Nothing would read the
 * terms again before a while, so the answer, the workspace's new `terms`, replaces the cached one of
 * THAT workspace: the prompt goes, and a workspace switched to meanwhile keeps its own.
 * A 409 means the versions changed while the prompt was open: the current ones are read again, and
 * the prompt asks for them. A reading of the terms under way when accepting is called off first, so
 * that its older answer never replaces the new one.
 */
export const useAcceptOrganizationTerms = (
  options?: Omit<
    UseMutationOptions<Organization, ApiError, AcceptOrganizationTermsParams>,
    'mutationFn'
  >,
) => {
  const { onMutate, onSuccess, onError, ...restOptions } = options || {};
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: acceptOrganizationTerms,
    onMutate: async (...args) => {
      // A reading under way (the window came back) would land after the answer and bring the prompt back
      await queryClient.cancelQueries({ queryKey: organizationTermsQueryKey(args[0].organizationId), exact: true });
      return onMutate?.(...args);
    },
    onSuccess: (...args) => {
      const [organization, variables] = args;
      queryClient.setQueryData(organizationTermsQueryKey(variables.organizationId), organization);
      onSuccess?.(...args);
    },
    onError: (...args) => {
      const [error, variables] = args;
      if (error.httpCode === 409) {
        queryClient.invalidateQueries({
          queryKey: organizationTermsQueryKey(variables.organizationId),
          exact: true,
        });
      }
      onError?.(...args);
    },
    ...restOptions,
  });
};
