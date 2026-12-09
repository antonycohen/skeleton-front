import { AdminEmailPreview } from '@skeleton/core-api-models';
import { useQuery, UseQueryOptions } from '@tanstack/react-query';
import { ApiError, skeletonApi } from '../../api';
import { adminEmailsQueryKeys } from './admin-emails-query-keys';

export const getAdminEmailPreview = async (
  templateName: string,
): Promise<AdminEmailPreview> => {
  return await skeletonApi.adminEmails.getAdminEmailPreview(templateName);
};

/** An e-mail rendered with sample values: `password-reset`, `organization-invitation`. */
export const useGetAdminEmailPreview = (
  templateName: string,
  options?: Omit<UseQueryOptions<AdminEmailPreview, ApiError>, 'queryKey'>,
) =>
  useQuery({
    queryKey: adminEmailsQueryKeys.emailPreview(templateName),
    queryFn: () => getAdminEmailPreview(templateName),
    ...options,
  });
