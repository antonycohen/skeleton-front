import {
  useMutation,
  UseMutationOptions,
  useQueryClient,
} from '@tanstack/react-query';
import { Organization } from '@skeleton/core-api-models';
import { ApiError, skeletonApi } from '../../api';
import {
  ORGANIZATION_TERMS_DETAILS_FIELDS,
  organizationTermsDetailsQueryKey,
  organizationTermsQueryKey,
} from './use-get-organization-terms';

export type UpdateOrganizationTermsExemptionParams = {
  organizationId: string;
  /** `true` hides the terms prompt for the workspace, `false` shows it again. */
  exempt: boolean;
  /** Optional, a contract reference for instance. */
  reason?: string | null;
};

export const updateOrganizationTermsExemption = async (
  params: UpdateOrganizationTermsExemptionParams,
): Promise<Organization> =>
  skeletonApi.organizations.updateTermsExemption(
    params.organizationId,
    { exempt: params.exempt, reason: params.reason?.trim() ? params.reason.trim() : null },
    ORGANIZATION_TERMS_DETAILS_FIELDS,
  );

/**
 * Sets or clears a workspace's exemption from the terms prompt, from the back office. The API is the
 * gate: 403 for anyone but a super admin. The answer, the workspace's new `terms` with who exempted it,
 * when and why, replaces the back office's copy; the state alone, if cached, is read again.
 */
export const useUpdateOrganizationTermsExemption = (
  options?: Omit<
    UseMutationOptions<Organization, ApiError, UpdateOrganizationTermsExemptionParams>,
    'mutationFn'
  >,
) => {
  const { onMutate, onSuccess, ...restOptions } = options || {};
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateOrganizationTermsExemption,
    onMutate: async (...args) => {
      // An older reading landing after the answer would show the previous state again
      await queryClient.cancelQueries({ queryKey: organizationTermsDetailsQueryKey(args[0].organizationId), exact: true });
      return onMutate?.(...args);
    },
    onSuccess: (...args) => {
      const [organization, variables] = args;
      queryClient.setQueryData(organizationTermsDetailsQueryKey(variables.organizationId), organization);
      queryClient.invalidateQueries({ queryKey: organizationTermsQueryKey(variables.organizationId), exact: true });
      onSuccess?.(...args);
    },
    ...restOptions,
  });
};
