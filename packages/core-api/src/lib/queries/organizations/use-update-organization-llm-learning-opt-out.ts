import {
  useMutation,
  UseMutationOptions,
  useQueryClient,
} from '@tanstack/react-query';
import { Organization } from '@skeleton/core-api-models';
import { ApiError, skeletonApi } from '../../api';

export type UpdateOrganizationLlmLearningOptOutParams = {
  organizationId: string;
  /** `true` opts the workspace out of LLM learning, `false` opts it back in. */
  optedOut: boolean;
};

export const updateOrganizationLlmLearningOptOut = async (
  params: UpdateOrganizationLlmLearningOptOutParams,
): Promise<Organization> => {
  return params.optedOut
    ? await skeletonApi.organizations.optOutOfLlmLearning(params.organizationId)
    : await skeletonApi.organizations.optBackIntoLlmLearning(params.organizationId);
};

/**
 * Switches a workspace's LLM learning opt-out from the back office. The API is the gate:
 * 403 for anyone but a super admin.
 *
 * The LLM runs are invalidated with the organization: the switch is retroactive, so every run of
 * the workspace changes its `learningAllowed`.
 */
export const useUpdateOrganizationLlmLearningOptOut = (
  options?: Omit<
    UseMutationOptions<
      Organization,
      ApiError,
      UpdateOrganizationLlmLearningOptOutParams
    >,
    'mutationFn'
  >,
) => {
  const { onSuccess, ...restOptions } = options || {};
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateOrganizationLlmLearningOptOut,
    onSuccess: (...args) => {
      queryClient.invalidateQueries({ queryKey: ['organizations'] });
      queryClient.invalidateQueries({
        queryKey: ['organization', args[1].organizationId],
      });
      queryClient.invalidateQueries({ queryKey: ['llm-runs'] });
      queryClient.invalidateQueries({ queryKey: ['llm-run'] });
      onSuccess?.(...args);
    },
    ...restOptions,
  });
};
