import { ReadAppConfiguration } from '@skeleton/core-api-models';
import { ApiError, skeletonApi } from '../../api';
import { useQuery, UseQueryOptions } from '@tanstack/react-query';

export interface GetAppConfigurationParams {
  /** The workspace the flags are read in: they may differ from one to another. Null: in none. */
  workspaceId: string | null;
}

export const getAppConfiguration = async ({
  workspaceId,
}: GetAppConfigurationParams): Promise<ReadAppConfiguration> => {
  return await skeletonApi.appConfiguration.getAppConfiguration(workspaceId);
};

export const useGetAppConfiguration = (
  params: GetAppConfigurationParams,
  options?: Omit<UseQueryOptions<ReadAppConfiguration, ApiError>, 'queryKey'>,
) =>
  useQuery({
    queryKey: ['app-configuration', params.workspaceId],
    queryFn: () => getAppConfiguration(params),
    ...options,
  });
