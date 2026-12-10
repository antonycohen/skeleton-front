import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DirectoryManagedCell, MemberStatusCell, SsoLinkedCell } from './use-team-members-columns';

describe('SsoLinkedCell', () => {
  it('badges a member bound to the workspace connection', () => {
    render(<SsoLinkedCell member={{ ssoLinked: true }} />);

    expect(screen.getByText('SSO')).toBeTruthy();
  });

  it('shows a dash when the member never signed in through the connection', () => {
    render(<SsoLinkedCell member={{ ssoLinked: false }} />);

    expect(screen.queryByText('SSO')).toBeNull();
    expect(screen.getByText('-')).toBeTruthy();
  });

  it('shows a dash when the API hides the binding from the viewer', () => {
    render(<SsoLinkedCell member={{ ssoLinked: null }} />);

    expect(screen.queryByText('SSO')).toBeNull();
    expect(screen.getByText('-')).toBeTruthy();
  });
});

describe('DirectoryManagedCell', () => {
  it('badges a member the directory manages', () => {
    render(<DirectoryManagedCell member={{ scimManaged: true }} />);

    expect(screen.getByText('Directory')).toBeTruthy();
  });

  it('shows a dash for a member it does not manage, or when the API hides it from the viewer', () => {
    const { unmount } = render(<DirectoryManagedCell member={{ scimManaged: false }} />);
    expect(screen.queryByText('Directory')).toBeNull();
    expect(screen.getByText('-')).toBeTruthy();
    unmount();

    render(<DirectoryManagedCell member={{ scimManaged: null }} />);
    expect(screen.queryByText('Directory')).toBeNull();
    expect(screen.getByText('-')).toBeTruthy();
  });
});

describe('MemberStatusCell', () => {
  it('reads Deactivated by directory for a suspended member the directory manages', () => {
    render(<MemberStatusCell member={{ status: 'suspended', scimManaged: true }} />);

    expect(screen.getByText('Deactivated by directory')).toBeTruthy();
  });

  it('reads Suspended for a member suspended by hand', () => {
    render(<MemberStatusCell member={{ status: 'suspended', scimManaged: false }} />);

    expect(screen.getByText('Suspended')).toBeTruthy();
  });
});
