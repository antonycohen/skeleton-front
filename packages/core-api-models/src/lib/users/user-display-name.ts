/**
 * How a list names a user. An account erased after its deletion keeps its id (it is still the author of
 * what it wrote: chat messages, tokens, acceptances), but has no name and no address left: it reads
 * "Deleted user", never an empty cell or "null null".
 *
 * The models know no locale: a screen passes its translated label (`t('common.deletedUser')`) as
 * `deletedUserLabel`; the English one is the default for code that shows no text.
 */
export const DELETED_USER_LABEL = 'Deleted user';

type NamedUser = {
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
};

const fullName = (user: NamedUser): string =>
  [user.firstName, user.lastName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' ');

/** Whether this is an erased account: nothing left to name it by. */
export const isErasedUser = (user: NamedUser): boolean => !fullName(user) && !user.email?.trim();

/** The user's name; else their address; else, a user with neither, "Deleted user" (`deletedUserLabel`). */
export const userDisplayName = (user: NamedUser, deletedUserLabel: string = DELETED_USER_LABEL): string =>
  fullName(user) || user.email?.trim() || deletedUserLabel;
