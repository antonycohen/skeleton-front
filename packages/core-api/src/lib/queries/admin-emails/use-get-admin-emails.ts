import { AdminEmail } from '@skeleton/core-api-models';
import { useQuery, UseQueryOptions } from '@tanstack/react-query';
import { ApiError, skeletonApi } from '../../api';
import { adminEmailsQueryKeys } from './admin-emails-query-keys';

export const getAdminEmails = async (): Promise<AdminEmail[]> => {
  return await skeletonApi.adminEmails.getAdminEmails();
};

/** Every e-mail the backend sends, ordered by category, with its Brevo template. */
export const useGetAdminEmails = (
  options?: Omit<UseQueryOptions<AdminEmail[], ApiError>, 'queryKey'>,
) =>
  useQuery({
    queryKey: adminEmailsQueryKeys.emails(),
    queryFn: getAdminEmails,
    ...options,
  });
