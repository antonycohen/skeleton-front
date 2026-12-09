import { useGetOrganizationTerms, useGetUserOrganizations } from '@skeleton/core-api';
import { ReadOrganizationTerms } from '@skeleton/core-api-models';
import { useConnectedUser } from '@skeleton/core-store-session';
import { useCurrentOrganization, useGetCurrentWorkspaceId } from '@skeleton/core-workspace';
import { useTranslation } from '@skeleton/core-translations';
import { TermsAcceptanceModal } from './terms-acceptance-modal';

/** The same list as the workspace routes read: served from their cache, no request of its own. */
const USER_ORGANIZATIONS_FIELDS = { id: null, name: null };

/** Whether this workspace waits for an acceptance of the current terms: neither accepted nor exempted. */
export const isTermsAcceptanceDue = (terms: ReadOrganizationTerms | null | undefined): terms is ReadOrganizationTerms =>
  !!terms && !terms.accepted && !terms.promptHidden;

/**
 * Mounts the terms prompt for a member of the current workspace, whatever their role (admin, editor or
 * viewer: `canAccept`), when it has not accepted the current versions. The first member to accept accepts
 * for the workspace, and nobody is asked after. Inside a workspace only: it reads the workspace of the URL,
 * so the portal, the pages before a workspace exists and the public pages never show it. Nothing shows until the
 * workspace's `terms` are in (no flash while they load), nor when they cannot be read (an older
 * backend's 400, a refusal): the prompt is the web app's, the API never blocks. Keyed by workspace, so
 * switching workspace starts the next one's prompt clean, whatever the previous one was doing.
 */
export const WorkspaceTermsGate = () => {
  const { t } = useTranslation();
  const organizationId = useGetCurrentWorkspaceId();
  const organization = useCurrentOrganization();
  const connectedUser = useConnectedUser();
  const { data } = useGetOrganizationTerms(organizationId);
  const terms = data?.id === organizationId ? data.terms : null;
  const due = isTermsAcceptanceDue(terms) && terms.canAccept;

  const { data: userOrganizations } = useGetUserOrganizations(
    {
      staticParams: { userId: connectedUser?.id as string },
      fields: USER_ORGANIZATIONS_FIELDS,
      offset: 0,
      limit: 100,
    },
    { enabled: due && !!connectedUser?.id },
  );

  if (!due) {
    return null;
  }

  const otherWorkspaces = (userOrganizations?.data ?? [])
    .filter((other) => !!other.id && other.id !== organizationId)
    .map((other) => ({ id: other.id as string, name: other.name ?? t('workspaces.terms.prompt.untitledWorkspace') }));

  return (
    <TermsAcceptanceModal
      key={organizationId}
      organizationId={organizationId}
      organizationName={organization.name}
      terms={terms}
      otherWorkspaces={otherWorkspaces}
    />
  );
};
