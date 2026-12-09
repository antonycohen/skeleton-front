/** The cache key of a workspace's archives (one entry per workspace). */
export const workspaceArchivesQueryKey = (organizationId: string) => ['workspace-archives', organizationId] as const;

/** The cache key of a workspace's deletion process (back office). */
export const workspaceDeletionProcessQueryKey = (organizationId: string) =>
  ['workspace-deletion-process', organizationId] as const;
