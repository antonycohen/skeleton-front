import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const toastSuccess = vi.fn();
vi.mock('sonner', () => ({ toast: { success: (...args: unknown[]) => toastSuccess(...args) } }));

const { EntityRef } = await import('./entity-ref');

const ID = '1aff8101-8725-4dab-b32a-dedf6cf7b75d';
const writeText = vi.fn(() => Promise.resolve());

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(navigator, { clipboard: { writeText } });
});

const renderRef = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('EntityRef', () => {
  it('shows the name, linking to the record, with the full id on hover', () => {
    renderRef(<EntityRef kind="workspace" id={ID} name="Acme" />);
    const link = screen.getByRole('link', { name: 'Acme' });
    expect(link.getAttribute('href')).toBe(`/workspaces/${ID}`);
    expect(link.closest('[title]')?.getAttribute('title')).toBe(`Workspace ${ID}`);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('without a name, shows the short id, still linking, and copies the full id', async () => {
    renderRef(<EntityRef kind="user" id={ID} name={null} />);
    expect(screen.getByRole('link', { name: '1aff8101' }).getAttribute('href')).toBe(`/users/${ID}`);

    fireEvent.click(screen.getByRole('button', { name: 'User: copy the full id' }));
    expect(writeText).toHaveBeenCalledWith(ID);
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('User id copied'));
  });

  it('does not link a kind without a page, and shows a dash without an id', () => {
    const { container } = renderRef(<EntityRef kind="job" id={ID} />);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('1aff8101')).toBeTruthy();
    container.remove();

    renderRef(<EntityRef kind="workspace" id={null} />);
    expect(screen.getByText('—')).toBeTruthy();
  });
});
