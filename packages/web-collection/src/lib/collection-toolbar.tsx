'use client';

import { Cross2Icon } from '@radix-ui/react-icons';
import { RowData } from '@tanstack/react-table';
import { Button, InputGroup, InputGroupAddon, InputGroupInput } from '@skeleton/web-components';
import { SearchIcon } from 'lucide-react';
import { useTranslation } from '@skeleton/core-translations';
import { useEffect, useRef, useState } from 'react';
import { useCollectionDefaults } from './collection-defaults';
import {
  CollectionFacetedFilter,
  CollectionFacetedFilterProps,
} from './collection-faceted-filter';
import { CollectionViewOptions } from './collection-view-options';
import { CollectionTable } from './collection-features';

interface FacetedFilterConfiguration<TData>
  extends Omit<CollectionFacetedFilterProps<RowData, unknown>, 'column'> {
  /**
   * A top-level column. Not `ObjectDotNotation<TData>`: on a deep model with cycles it does not
   * resolve (TS2589), and a facet filters on a column of the row itself.
   */
  columnId: Extract<keyof TData, string>;
  queryParamName: string;
}

interface TextFilterConfiguration {
  placeholder: string;
  queryParamName: string;
}

// TData is left unconstrained: `ObjectDotNotation` of a `RowData`-constrained type does not resolve
// (TS2589). The table, which needs the constraint, gets it by intersection.
export interface CollectionToolbarProps<TData> {
  table: CollectionTable<TData & RowData>;
  showColumnSelector: boolean;
  textFilter?: TextFilterConfiguration;
  facetedFilters?: FacetedFilterConfiguration<TData>[];
  actions?: React.ReactNode;
  /** Search, filters, columns and count; off on a list with nothing in it yet, where only the actions stay. */
  controls?: boolean;
  /** Changes when the list's "Clear filters" is clicked: the search field drops what it holds too. */
  searchResetKey?: number;
}

/**
 * The search field's text, sent on after `delayMs` without a keystroke (at once when 0). It follows
 * the collection's own filter when that changes elsewhere (a link, the history), and when `resetKey`
 * changes ("Clear filters", which may leave the filter as it was), dropping a text still waiting.
 */
function useDebouncedSearch(applied: string, apply: (value: string) => void, delayMs: number, resetKey = 0) {
  const [value, setValue] = useState(applied);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // The last text sent on: `applied` coming back as it is no change made elsewhere, and what was typed
  // meanwhile goes on waiting
  const sent = useRef(applied);
  const lastResetKey = useRef(resetKey);
  useEffect(() => {
    const reset = resetKey !== lastResetKey.current;
    lastResetKey.current = resetKey;
    if (!reset && applied === sent.current) return;
    sent.current = applied;
    clearTimeout(timer.current);
    timer.current = undefined;
    setValue(applied);
  }, [applied, resetKey]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const onChange = (next: string) => {
    setValue(next);
    if (delayMs <= 0) {
      sent.current = next;
      apply(next);
      return;
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = undefined;
      sent.current = next;
      apply(next);
    }, delayMs);
  };
  return { value, onChange };
}

export function CollectionToolbar<TData>({
  table,
  showColumnSelector,
  textFilter,
  facetedFilters,
  actions,
  controls = true,
  searchResetKey,
}: CollectionToolbarProps<TData>) {
  const { t } = useTranslation();
  const isFiltered = table.state.columnFilters.length > 0;
  const search = useDebouncedSearch(
    (table.state.globalFilter as string) ?? '',
    (value) => table.setGlobalFilter(value),
    useCollectionDefaults().searchDebounceMs ?? 0,
    searchResetKey,
  );

  return (
    <div className="flex items-center justify-between">
      <div
        className="flex flex-1 flex-col-reverse items-start gap-y-2 sm:flex-row sm:items-center sm:space-x-2"
        hidden={!controls}
      >
        {textFilter && (
          <InputGroup className="w-[280px]">
            <InputGroupAddon align="inline-start">
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              placeholder={textFilter.placeholder}
              value={search.value}
              onChange={(event) => search.onChange(event.target.value)}
            />
          </InputGroup>
        )}
        {facetedFilters && facetedFilters.length > 0 && (
          <div className="flex gap-x-2">
            {facetedFilters.map((filterConfig) => {
              const column = table.getColumn(filterConfig.columnId);
              return column ? (
                <CollectionFacetedFilter
                  key={filterConfig.columnId}
                  column={column}
                  title={filterConfig.title}
                  options={filterConfig.options}
                  single={filterConfig.single}
                />
              ) : null;
            })}
          </div>
        )}
        {isFiltered && (
          <Button
            variant="ghost"
            onClick={() => table.resetColumnFilters()}
            className="h-8 px-2 lg:px-3"
          >
            {t('collection.toolbar.reset')}
            <Cross2Icon className="ml-2 h-4 w-4" />
          </Button>
        )}
        {/* Shaping the list stays on the left (search, filters, columns); the right is for the page's actions. */}
        {showColumnSelector && <CollectionViewOptions table={table} />}
        <div className="text-muted-foreground body line-clamp-1">
          {t('collection.toolbar.results', { count: table.getRowCount() })}
        </div>
      </div>
      <div className="ml-auto flex items-center gap-2">
        {actions}
      </div>
    </div>
  );
}
