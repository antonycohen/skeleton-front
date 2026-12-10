import { createContext, useContext, type ReactNode } from 'react';

/**
 * Defaults for every collection under the provider, where a collection does not set its own: an app
 * (the back office) sets them once. Without a provider, collections keep their built-in defaults
 * (10 rows, sizes 10 to 50, a request per keystroke).
 */
export type CollectionDefaults = {
  /** Rows per page until the user picks another size. */
  pageSize?: number;
  /** The sizes offered under "Rows per page"; must include `pageSize`. */
  pageSizeOptions?: number[];
  /** Wait this long after the last keystroke before searching (one request per pause, not per key). */
  searchDebounceMs?: number;
};

const CollectionDefaultsContext = createContext<CollectionDefaults>({});

export function CollectionDefaultsProvider({ value, children }: { value: CollectionDefaults; children: ReactNode }) {
  return <CollectionDefaultsContext.Provider value={value}>{children}</CollectionDefaultsContext.Provider>;
}

export const useCollectionDefaults = () => useContext(CollectionDefaultsContext);
