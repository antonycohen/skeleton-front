import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Collection, CollectionDefaultsProvider } from '@skeleton/web-collection';
import type { ComponentProps } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// web-collection has no test target of its own: its debounced search is tested here.

type Row = { id: string; name: string; kind: string };
type Props = ComponentProps<typeof Collection<Row>>;

/** The search text of each request, the latest last. */
const asked: unknown[] = [];
const ROWS: Row[] = [{ id: 'row-1', name: 'First row', kind: 'b' }];
const NO_ROWS: Row[] = [];
/** One row, none once searched or filtered: a list empty from the start has no search field. */
const useRows = ((params: { filters?: { term?: string; kind?: string[] } }) => {
  const term = params.filters?.term;
  asked.push(term);
  const data = term || params.filters?.kind?.length ? NO_ROWS : ROWS;
  return { data: { data, pagination: { count: data.length, offset: 0, limit: 10 } }, isPending: false, error: null };
}) as unknown as Props['useQueryFn'];

beforeEach(() => {
  vi.useFakeTimers();
  asked.length = 0;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const search = () => screen.getByPlaceholderText('Search…') as HTMLInputElement;
const type = (value: string) => fireEvent.change(search(), { target: { value } });
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

/** `filtered`: opened with a kind picked (from the address), and no search. */
function renderList({ filtered = false } = {}) {
  const address = filtered ? `/?filters=${encodeURIComponent(JSON.stringify([{ id: 'kind', value: ['a'] }]))}` : '/';
  render(
    <MemoryRouter initialEntries={[address]}>
      <CollectionDefaultsProvider value={{ searchDebounceMs: 300 }}>
        <Collection<Row>
          columns={[
            { accessorKey: 'name', header: 'Name' },
            { accessorKey: 'kind', header: 'Kind' },
          ]}
          useQueryFn={useRows}
          useLocationAsState={filtered}
          filtersConfiguration={{
            textFilter: { placeholder: 'Search…', queryParamName: 'term' },
            facetedFilters: [{ columnId: 'kind', queryParamName: 'kind', title: 'Kind', options: [{ label: 'A', value: 'a' }] }],
          }}
        />
      </CollectionDefaultsProvider>
    </MemoryRouter>,
  );
}

describe('Collection, the debounced search', () => {
  it('drops the text still waiting when the filters are cleared', () => {
    renderList();
    type('zz');
    wait(300);
    expect(asked.at(-1)).toBe('zz');

    type('zzq');
    fireEvent.click(screen.getByRole('button', { name: /clear/i }));
    wait(1000);

    expect(search().value).toBe('');
    expect(asked).not.toContain('zzq');
    expect(asked.at(-1) || undefined).toBeUndefined();
  });

  it('drops a text still waiting when Clear filters leaves the search as it was (none)', () => {
    renderList({ filtered: true });
    type('acm');
    fireEvent.click(screen.getByRole('button', { name: /^clear filters$/i }));
    wait(1000);

    expect(search().value).toBe('');
    expect(asked).not.toContain('acm');
  });

  it('keeps what is typed while the previous text is sent', () => {
    renderList();
    type('a');
    wait(300);
    type('ab');
    expect(search().value).toBe('ab');

    wait(300);
    expect(search().value).toBe('ab');
    expect(asked.at(-1)).toBe('ab');
  });
});
