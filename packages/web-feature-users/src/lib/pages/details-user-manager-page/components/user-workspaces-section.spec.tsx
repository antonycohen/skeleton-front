import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { Organization } from '@skeleton/core-api-models';

const USER_ID = 'a1a1a1a1-0000-4000-8000-000000000001';
const FIRST_ID = 'c0c0c0c0-0000-4000-8000-000000000001';
const SECOND_ID = 'c0c0c0c0-0000-4000-8000-000000000002';

const organization = (overrides: Partial<Organization>) =>
  ({
    type: 'business',
    status: 'active',
    deleteAt: null,
    createdAt: '2026-09-01T10:00:00Z',
    ...overrides,
  }) as Organization;

const WORKSPACES = [
  organization({ id: FIRST_ID, name: 'Globex' }),
  organization({ id: SECOND_ID, name: 'Acme', deleteAt: '2026-12-01T10:00:00Z' }),
];
const ROLES = [
  { id: FIRST_ID, memberRole: 'admin' },
  { id: SECOND_ID, memberRole: null },
] as Organization[];

let response: { data: Organization[]; total: number } = { data: WORKSPACES, total: WORKSPACES.length };
/** The role query fails, as on an API that does not know member_role. */
let rolesFail = false;
const useGetUserOrganizations = vi.fn();

type Params = {
  fields?: Record<string, unknown>;
  staticParams?: { userId: string };
  sort?: { field: string; direction: string };
};
type Options = { select?: (response: unknown) => unknown };
const asksForRole = (params: Params) => !!params.fields && 'memberRole' in params.fields;

vi.mock('@skeleton/core-api', () => ({
  useGetUserOrganizations: (params: Params, options?: Options) => {
    useGetUserOrganizations(params, options);
    const page = (data: Organization[]) => ({
      data,
      pagination: { count: response.total, offset: 0, limit: 10 },
    });
    if (asksForRole(params)) {
      return rolesFail
        ? { data: undefined, error: new Error('Unknown field: memberRole'), isPending: false }
        : { data: page(ROLES), error: null, isPending: false };
    }
    const data = page(response.data);
    return { data: options?.select ? options.select(data) : data, error: null, isPending: false };
  },
}));

const { UserWorkspacesSection } = await import('./user-workspaces-section');

const renderSection = () =>
  render(
    <MemoryRouter initialEntries={[`/users/${USER_ID}`]}>
      <Routes>
        <Route path="/users/:userId" element={<UserWorkspacesSection userId={USER_ID} />} />
      </Routes>
    </MemoryRouter>,
  );

const calledParams = () => useGetUserOrganizations.mock.calls.map(([params]) => params as Params);
/** The parameters of the workspace list query (the one that does not ask for the role). */
const listParams = () => calledParams().find((params) => !asksForRole(params));

beforeEach(() => {
  vi.clearAllMocks();
  response = { data: WORKSPACES, total: WORKSPACES.length };
  rolesFail = false;
});

describe('UserWorkspacesSection', () => {
  it("reads the user's own workspaces, sorted by name", () => {
    renderSection();

    const params = listParams();
    expect(params?.staticParams).toEqual({ userId: USER_ID });
    expect(params?.sort).toEqual({ field: 'name', direction: 'asc' });
  });

  it('links every workspace to its back office page and shows its status', () => {
    renderSection();

    const globexLink = screen.getByRole('link', { name: 'Globex' });
    expect(globexLink.getAttribute('href')).toBe(`/workspaces/${FIRST_ID}`);
    expect(within(globexLink.closest('tr') as HTMLElement).getByText('Active')).toBeTruthy();

    const acmeRow = screen.getByRole('link', { name: 'Acme' }).closest('tr') as HTMLElement;
    expect(within(acmeRow).getByText('Deletion pending')).toBeTruthy();
  });

  it("shows the user's role in each workspace, read in a query of its own", () => {
    renderSection();

    const globexRow = screen.getByRole('link', { name: 'Globex' }).closest('tr') as HTMLElement;
    expect(within(globexRow).getByText('Admin')).toBeTruthy();
    const acmeRow = screen.getByRole('link', { name: 'Acme' }).closest('tr') as HTMLElement;
    expect(within(acmeRow).queryByText('Admin')).toBeNull();

    // The list itself never asks for member_role, so an API without it cannot fail the list.
    expect(listParams()?.fields).not.toHaveProperty('memberRole');
    const roleQuery = calledParams().find(asksForRole);
    expect(roleQuery?.fields).toEqual({ id: null, memberRole: null });
    expect(roleQuery?.staticParams).toEqual({ userId: USER_ID });
  });

  it('still lists the workspaces when the role cannot be read', () => {
    rolesFail = true;
    renderSection();

    const globexRow = screen.getByRole('link', { name: 'Globex' }).closest('tr') as HTMLElement;
    expect(within(globexRow).getByText('Active')).toBeTruthy();
    expect(within(globexRow).queryByText('Admin')).toBeNull();
  });

  it('says so when the user belongs to no workspace', () => {
    response = { data: [], total: 0 };
    renderSection();

    expect(screen.getByText('This person is not a member of any workspace.')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });
});
