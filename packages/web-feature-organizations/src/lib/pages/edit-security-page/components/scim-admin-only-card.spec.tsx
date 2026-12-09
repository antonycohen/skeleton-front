import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ScimAdminOnlyCard } from './scim-admin-only-card';

describe('ScimAdminOnlyCard', () => {
  it('tells a member that admins own provisioning, and offers no token action', () => {
    render(<ScimAdminOnlyCard status="disabled" />);

    expect(screen.getByText('Provisioning (SCIM)')).toBeTruthy();
    expect(screen.getByText('Off')).toBeTruthy();
    expect(screen.getByText('Only workspace admins can change this setting.')).toBeTruthy();
    expect(screen.queryByText('Generate token')).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('says so when the directory manages the members', () => {
    render(<ScimAdminOnlyCard status="enabled" />);

    expect(screen.getByText('On')).toBeTruthy();
    expect(screen.getByText(/adds, updates and deactivates its members/)).toBeTruthy();
  });

  it('shows no state while it is unknown', () => {
    render(<ScimAdminOnlyCard status={null} />);

    expect(screen.queryByText('On')).toBeNull();
    expect(screen.queryByText('Off')).toBeNull();
  });
});
