import { useEffect } from 'react';
import { toast } from 'sonner';
import type { User } from '@skeleton/core-api-models';
import { type FieldQuery, useAcknowledgeDeletionCancellation, useGetUserById } from '@skeleton/core-api';
import { useConnectedUser } from '@skeleton/core-store-session';
import { useTranslation } from '@skeleton/core-translations';

/**
 * The stamp alone, in a query of its own: never added to the session user's fields, so that an API that
 * doesn't know it yet (a 400 for an unknown field) costs the notice only. Null, not undefined: a query
 * key's hash drops undefined values.
 */
const DELETION_CANCELLED_FIELDS: FieldQuery<User> = { id: null, deletionCancelledAt: null };

/**
 * The stamps said in this page load (`userId:stamp`). Outside the component, so that a remount (the
 * protected tree mounts again, a refetch brings the stamp back after an acknowledgement that failed) does
 * not say it a second time. A sign-in always loads the page anew: its stamp is said.
 */
const said = new Set<string>();

/**
 * After a sign-in that cancelled the deletion scheduled on the account, says so once: the API stamps
 * `deletion_cancelled_at` at the sign-in, the app shows the notice and tells the API, which clears it, so
 * that no other page, tab or device says it again; the cached stamp is cleared with it
 * (`useAcknowledgeDeletionCancellation`). Should telling the API fail, the notice is not repeated in this
 * page load nor retried: the next page load says it again. Nothing while the stamp is unknown (loading,
 * failed, or an API without the field).
 */
export function useDeletionCancelledNotice(): void {
  const { t } = useTranslation();
  const userId = useConnectedUser()?.id ?? null;
  const { data: user } = useGetUserById(
    { id: userId ?? '', fields: DELETION_CANCELLED_FIELDS },
    { enabled: !!userId, retry: false },
  );
  const acknowledge = useAcknowledgeDeletionCancellation();
  const { mutate } = acknowledge;
  const cancelledAt = user?.deletionCancelledAt ?? null;

  useEffect(() => {
    if (!userId || !cancelledAt || said.has(`${userId}:${cancelledAt}`)) return;
    said.add(`${userId}:${cancelledAt}`);
    toast.success(t('account.deleteAccount.cancelled.title'), {
      description: t('account.deleteAccount.cancelled.description'),
      duration: 10_000,
    });
    mutate({ userId });
  }, [userId, cancelledAt, mutate, t]);
}

/** Mounted once in the signed-in app: renders nothing. */
export const DeletionCancelledNotice = () => {
  useDeletionCancelledNotice();
  return null;
};
