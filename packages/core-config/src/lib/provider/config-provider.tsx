import React, { ReactNode } from 'react';
import { useGetAppConfiguration } from '@skeleton/core-api';
import { ReadAppConfiguration } from '@skeleton/core-api-models';

export interface ConfigContextValue {
  config: ReadAppConfiguration | undefined;
  isLoading: boolean;
}

export const ConfigContext = React.createContext<ConfigContextValue>({
  config: undefined,
  isLoading: false,
});

export interface ConfigProviderProps {
  /**
   * The workspace the flags are read in, for the screens of a workspace. Without it, they are the
   * ones of the person outside any workspace.
   */
  workspaceId?: string;
  children: ReactNode;
}

/**
 * Loads the feature flags `useConfig` reads. Mounted once around the app, and again around the
 * screens of a workspace (with its `workspaceId`), whose flags may differ: the nearest one counts.
 *
 * The screens of a workspace wait for its flags. Read before them, a flag is at its default, and a
 * route behind it redirects: a link to a page only this workspace has would be lost. So they wait
 * through the retries of a failed request too (`isFetched`, not `failureCount`), and render with the
 * defaults only once all of them have failed.
 */
export function ConfigProvider({ workspaceId, children }: ConfigProviderProps) {
  const { data, isLoading, isFetched } = useGetAppConfiguration({
    workspaceId: workspaceId ?? null,
  });
  const isReady = workspaceId === undefined || isFetched;

  return (
    <ConfigContext.Provider value={{ config: data, isLoading }}>
      {isReady && children}
    </ConfigContext.Provider>
  );
}

export default ConfigProvider;
