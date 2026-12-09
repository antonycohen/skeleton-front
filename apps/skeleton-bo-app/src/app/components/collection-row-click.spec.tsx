import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Collection } from '@skeleton/web-collection';
import type { ComponentProps } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The list is web-collection's, which has no test target of its own: its row clicks are tested here.

type Row = { id: string; name: string };
type Props = ComponentProps<typeof Collection<Row>>;

const ROWS: Row[] = [{ id: 'row-1', name: 'First row' }];
const useRows = (() => ({
  data: { data: ROWS, pagination: { count: 1, offset: 0, limit: 10 } },
  isPending: false,
  error: null,
})) as unknown as Props['useQueryFn'];

const Path = () => <output>{useLocation().pathname}</output>;
const openWindow = vi.fn();
const onRowClick = vi.fn();
const onSelectionChange = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(window, 'open').mockImplementation(openWindow);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderList(rowHref?: Props['rowHref']) {
  render(
    <MemoryRouter initialEntries={['/list']}>
      <Collection<Row>
        columns={[{ accessorKey: 'name', header: 'Name' }]}
        useQueryFn={useRows}
        rowHref={rowHref}
        onRowClick={onRowClick}
        canBeSelected
        onSelectionChange={onSelectionChange}
      />
      <Path />
    </MemoryRouter>,
  );
  return screen.getByText('First row');
}

const middleClick = (element: HTMLElement) =>
  fireEvent(element, new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }));
const isSelected = () => screen.getByText('First row').closest('tr')?.getAttribute('data-state') === 'selected';

describe('Collection, a click on a row', () => {
  it('only opens the new tab on Ctrl, Cmd or the middle button', () => {
    const cell = renderList((row) => `/rows/${row.id}`);

    fireEvent.click(cell, { ctrlKey: true });
    fireEvent.click(cell, { metaKey: true });
    middleClick(cell);

    expect(openWindow.mock.calls).toEqual(Array(3).fill(['/rows/row-1', '_blank', 'noopener']));
    expect(onRowClick).not.toHaveBeenCalled();
    expect(isSelected()).toBe(false);
    expect(screen.getByRole('status').textContent).toBe('/list');
  });

  it('acts, selects and opens the page here on a plain click', () => {
    fireEvent.click(renderList((row) => `/rows/${row.id}`));

    expect(onRowClick).toHaveBeenCalledWith(ROWS[0]);
    expect(openWindow).not.toHaveBeenCalled();
    expect(screen.getByRole('status').textContent).toBe('/rows/row-1');
  });

  it('opens nothing at the end of a text selection in the row, with a page to open only', () => {
    const cell = renderList((row) => `/rows/${row.id}`);
    vi.spyOn(window, 'getSelection').mockReturnValue({
      toString: () => 'First',
      anchorNode: cell,
    } as unknown as Selection);

    fireEvent.click(cell);
    expect(onRowClick).not.toHaveBeenCalled();
    expect(isSelected()).toBe(false);
    expect(screen.getByRole('status').textContent).toBe('/list');

    // Text selected elsewhere on the page does not count.
    vi.spyOn(window, 'getSelection').mockReturnValue({
      toString: () => 'Elsewhere',
      anchorNode: document.body,
    } as unknown as Selection);
    fireEvent.click(cell);
    expect(screen.getByRole('status').textContent).toBe('/rows/row-1');
  });

  it('does nothing on a middle click without a page to open; Ctrl+click still acts', () => {
    const cell = renderList();

    middleClick(cell);
    expect(onRowClick).not.toHaveBeenCalled();
    expect(isSelected()).toBe(false);

    fireEvent.click(cell, { ctrlKey: true });
    expect(onRowClick).toHaveBeenCalledWith(ROWS[0]);
    expect(isSelected()).toBe(true);
  });
});
