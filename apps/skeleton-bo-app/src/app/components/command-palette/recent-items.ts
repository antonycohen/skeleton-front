import { readAdminSearchHitSchema, type ReadAdminSearchHit } from '@skeleton/core-api-models';

/**
 * The records last opened from the palette, in this browser only: they do not follow a staff
 * member to another computer. Kept in localStorage, which can be missing or refuse a write (a private
 * window, blocked site data): the palette then simply has no recent items.
 */
export const RECENT_ITEMS_KEY = 'skeleton-bo.palette.recent-items.v1';
export const MAX_RECENT_ITEMS = 8;

const key = (hit: ReadAdminSearchHit) => `${hit.kind}:${hit.id}`;

/** Anything else (an older version's item, a value changed by hand) is left out: it would break the palette. */
const isHit = (value: unknown): value is ReadAdminSearchHit => readAdminSearchHitSchema.safeParse(value).success;

export function readRecentItems(storage: Storage | undefined = safeLocalStorage()): ReadAdminSearchHit[] {
  try {
    const raw = storage?.getItem(RECENT_ITEMS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(isHit).slice(0, MAX_RECENT_ITEMS) : [];
  } catch {
    return [];
  }
}

/** Puts the record first, once, and keeps the newest {@link MAX_RECENT_ITEMS}. Returns the new list. */
export function rememberRecentItem(
  hit: ReadAdminSearchHit,
  storage: Storage | undefined = safeLocalStorage(),
): ReadAdminSearchHit[] {
  const kept: ReadAdminSearchHit = {
    kind: hit.kind,
    id: hit.id,
    title: hit.title ?? null,
    subtitle: hit.subtitle ?? null,
    organizationId: hit.organizationId ?? null,
    organizationName: hit.organizationName ?? null,
  };
  const items = [kept, ...readRecentItems(storage).filter((item) => key(item) !== key(hit))].slice(0, MAX_RECENT_ITEMS);
  try {
    storage?.setItem(RECENT_ITEMS_KEY, JSON.stringify(items));
  } catch {
    // Storage full or refused: nothing to remember, nothing broken
  }
  return items;
}

export function forgetRecentItems(storage: Storage | undefined = safeLocalStorage()): void {
  try {
    storage?.removeItem(RECENT_ITEMS_KEY);
  } catch {
    // As above
  }
}

function safeLocalStorage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}
