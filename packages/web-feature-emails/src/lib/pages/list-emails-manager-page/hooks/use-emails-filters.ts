import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toEmailCategory } from '../../../shared';

/**
 * The list's filters: the category, kept in the address (`?category=security`, so that a link can
 * open the list on it), and the search typed, kept in the page. A category that is not one of
 * `categories` reads as none.
 */
export function useEmailsFilters(categories: readonly string[]) {
  const [searchParams, setSearchParams] = useSearchParams();
  const category = toEmailCategory(searchParams.get('category'), categories);
  const [search, setSearch] = useState('');

  const setCategory = useCallback(
    (next: string | undefined) =>
      setSearchParams(
        (previous) => {
          const params = new URLSearchParams(previous);
          if (next) params.set('category', next);
          else params.delete('category');
          return params;
        },
        { replace: true },
      ),
    [setSearchParams],
  );

  const clear = useCallback(() => {
    setSearch('');
    setCategory(undefined);
  }, [setCategory]);

  const isFiltered = category !== undefined || search.trim() !== '';

  return { category, setCategory, search, setSearch, clear, isFiltered };
}
