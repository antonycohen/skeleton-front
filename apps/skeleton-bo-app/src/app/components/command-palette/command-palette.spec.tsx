import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { skeletonApi } from '@skeleton/core-api';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandPalette } from './command-palette';

const hitOf = (title: string) => ({ kind: 'workspace' as const, id: `id-${title}`, title });

// cmdk needs both; jsdom has neither
vi.stubGlobal('ResizeObserver', class {
  observe() { /* nothing to observe */ }
  unobserve() { /* nothing to observe */ }
  disconnect() { /* nothing to observe */ }
});
Element.prototype.scrollIntoView = vi.fn();

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  localStorage.clear();
  vi.spyOn(skeletonApi.adminSearch, 'search').mockImplementation(async (q: string) => ({
    exactId: false,
    hits: q === 'acme' ? [hitOf('Acme')] : [],
  }));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const input = () => screen.getByPlaceholderText(/Search workspaces/);
const type = (value: string) => fireEvent.change(input(), { target: { value } });
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
/** Past the debounce, then the answer: React only starts the search once the first act() ends. */
const pause = async () => {
  await wait(300);
  await wait(50);
};

function open() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <CommandPalette open onOpenChange={() => undefined} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('CommandPalette', () => {
  it('drops the hits as soon as the text is cleared', async () => {
    localStorage.setItem('skeleton-bo.palette.recent-items.v1', JSON.stringify([hitOf('Opened before')]));
    open();
    type('acme');
    await pause();
    expect(screen.getByText('Acme')).toBeTruthy();

    type('');

    expect(screen.queryByText('Acme')).toBeNull();
    expect(screen.getByText('Opened before')).toBeTruthy();
  });

  it('never opens a hit of the previous text on Enter while the next one is searched', async () => {
    open();
    type('acme');
    await pause();
    expect(screen.getByText('Acme')).toBeTruthy();

    type('acmex');
    expect(screen.queryByText('Acme')).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('Searching…');
    fireEvent.keyDown(input(), { key: 'Enter' });
    expect(screen.queryByRole('option')).toBeNull();
  });

  it('says nothing matches of the text typed now only', async () => {
    open();
    type('zzqq');
    await pause();
    expect(screen.getByRole('status').textContent).toBe('Nothing matches “zzqq”.');

    type('zzqqx');
    expect(screen.getByRole('status').textContent).toBe('Searching…');

    await pause();
    expect(screen.getByRole('status').textContent).toBe('Nothing matches “zzqqx”.');
  });
});
