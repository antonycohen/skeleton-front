import {useEffect, useRef} from 'react';
import {usePostHog} from '@posthog/react';
import type {PostHog} from 'posthog-js';
import {useUserIdFromToken} from '@skeleton/core-store-oauth';
import {useSessionStore} from '@skeleton/core-store-session';
import {useWorkspaceStore} from '@skeleton/core-store-workspace';

/** Who PostHog was last told the events belong to. */
export type PostHogIdentity = {
  userId: string | null;
  workspaceId: string | null;
};

export const NO_IDENTITY: PostHogIdentity = {userId: null, workspaceId: null};

/** PostHog's group type for a workspace, the backend's too (its data collectors group under `organization`). */
export const ORGANIZATION_GROUP = 'organization';

type IdentityClient = Pick<PostHog, 'identify' | 'group' | 'reset'>;

/**
 * Brings PostHog from the identity it was last given (`previous`) to the current one, calling it
 * only for what changed, and returns the identity it now has:
 * - the user signed out, or another user's session took over: `reset` (a new anonymous id, groups
 *   dropped), so the next person's events never land on the previous one;
 * - a user it was not told about yet: `identify` with the user id alone (the person's properties
 *   come from the backend's identify, never from the browser);
 * - a workspace other than the last one: `group('organization', id)`. Leaving the workspace pages
 *   (a page outside `/w/:organizationId`) keeps the last one: those pages still belong to its session.
 */
export function syncPostHogIdentity(
  client: IdentityClient,
  previous: PostHogIdentity,
  current: PostHogIdentity,
): PostHogIdentity {
  let {userId, workspaceId} = previous;
  if (userId !== null && userId !== current.userId) {
    client.reset();
    userId = null;
    workspaceId = null;
  }
  if (current.userId === null) {
    return NO_IDENTITY;
  }
  if (userId !== current.userId) {
    client.identify(current.userId);
    userId = current.userId;
  }
  if (current.workspaceId !== null && current.workspaceId !== workspaceId) {
    client.group(ORGANIZATION_GROUP, current.workspaceId);
    workspaceId = current.workspaceId;
  }
  return {userId, workspaceId};
}

/**
 * Ties the app's PostHog events (pageviews, autocapture, `f.*`) to the signed-in user and the
 * workspace on screen, as the backend's `b.*` events are. The user counts once loaded, and only
 * while the access token still names them: a session the app drops (or a sign-out) clears the
 * token first, and PostHog is reset then.
 */
export const usePostHogIdentity = () => {
  const posthog = usePostHog();
  const tokenUserId = useUserIdFromToken();
  const connectedUserId = useSessionStore((state) => state.connectedUser?.id ?? null);
  const workspaceId = useWorkspaceStore((state) => state.workspaceId);
  const userId = connectedUserId !== null && connectedUserId === tokenUserId ? connectedUserId : null;
  const synced = useRef<PostHogIdentity>(NO_IDENTITY);

  useEffect(() => {
    if (!posthog) return;
    synced.current = syncPostHogIdentity(posthog, synced.current, {userId, workspaceId});
  }, [posthog, userId, workspaceId]);
};
