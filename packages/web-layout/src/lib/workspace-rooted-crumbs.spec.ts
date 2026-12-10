import { describe, expect, it } from 'vitest';
import { workspaceRootedCrumbs } from './use-breadcrumb';

const labels = { home: 'Home', workspaces: 'Workspaces' };

describe('workspaceRootedCrumbs', () => {
  it('roots a record in its workspace and the tab listing its kind', () => {
    expect(workspaceRootedCrumbs({ id: 'w-1', name: 'Acme' }, { label: 'Members', tab: 'members' }, labels)).toEqual([
      { label: 'Home', to: '/' },
      { label: 'Workspaces', to: '/workspaces' },
      { label: 'Acme', to: '/workspaces/w-1' },
      { label: 'Members', to: '/workspaces/w-1/members' },
    ]);
  });

  it('holds the place of a workspace not read yet', () => {
    expect(workspaceRootedCrumbs(undefined, { label: 'Members', tab: 'members' }, labels).slice(2)).toEqual([
      { label: '…', to: '/workspaces' },
      { label: 'Members', to: '/workspaces' },
    ]);
  });
});
