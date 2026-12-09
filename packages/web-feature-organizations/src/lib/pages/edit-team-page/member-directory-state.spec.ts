import { describe, expect, it } from 'vitest';
import {
  getMemberActionRestrictions,
  getMemberStatusDisplay,
  MANAGED_BY_DIRECTORY_REASON,
  ROLE_SET_BY_DIRECTORY_REASON,
} from './member-directory-state';

describe('getMemberActionRestrictions', () => {
  it('restricts nothing for a member the directory does not manage', () => {
    expect(
      getMemberActionRestrictions({ scimManaged: false, roleManaged: false, status: 'accepted' }, true),
    ).toEqual({
      suspension: 'suspend',
      suspensionDisabledReason: null,
      removeDisabledReason: null,
      changeRoleDisabledReason: null,
    });
  });

  it('leaves suspend and remove to the identity provider for a managed member', () => {
    expect(
      getMemberActionRestrictions({ scimManaged: true, roleManaged: false, status: 'accepted' }, true),
    ).toEqual({
      suspension: 'suspend',
      suspensionDisabledReason: MANAGED_BY_DIRECTORY_REASON,
      removeDisabledReason: MANAGED_BY_DIRECTORY_REASON,
      changeRoleDisabledReason: null,
    });
  });

  it('offers unsuspend for a suspended member, held back as well once the directory deactivated them', () => {
    expect(
      getMemberActionRestrictions({ scimManaged: false, roleManaged: false, status: 'suspended' }, true),
    ).toMatchObject({ suspension: 'unsuspend', suspensionDisabledReason: null });
    expect(
      getMemberActionRestrictions({ scimManaged: true, roleManaged: false, status: 'suspended' }, true),
    ).toMatchObject({
      suspension: 'unsuspend',
      suspensionDisabledReason: MANAGED_BY_DIRECTORY_REASON,
      removeDisabledReason: MANAGED_BY_DIRECTORY_REASON,
    });
  });

  it('holds the role change back while a group mapping sets the role', () => {
    expect(
      getMemberActionRestrictions({ scimManaged: true, roleManaged: true, status: 'accepted' }, true),
    ).toMatchObject({ changeRoleDisabledReason: ROLE_SET_BY_DIRECTORY_REASON });
  });

  // Both flags outlive the switch, but the API only refuses while SCIM is on
  it('restricts nothing once SCIM is switched off, even for a managed member of a mapped group', () => {
    for (const status of ['accepted', 'suspended'] as const) {
      expect(
        getMemberActionRestrictions({ scimManaged: true, roleManaged: true, status }, false),
      ).toEqual({
        suspension: status === 'suspended' ? 'unsuspend' : 'suspend',
        suspensionDisabledReason: null,
        removeDisabledReason: null,
        changeRoleDisabledReason: null,
      });
    }
  });

  // A viewer who may not read the SCIM settings gets null flags: the API stays the gate (409).
  it('restricts nothing when the flags are hidden from the viewer', () => {
    expect(
      getMemberActionRestrictions({ scimManaged: null, roleManaged: null, status: 'accepted' }, true),
    ).toEqual({
      suspension: 'suspend',
      suspensionDisabledReason: null,
      removeDisabledReason: null,
      changeRoleDisabledReason: null,
    });
  });
});

describe('getMemberStatusDisplay', () => {
  it('tells a member the directory deactivated from one suspended by hand', () => {
    expect(getMemberStatusDisplay({ status: 'suspended', scimManaged: true })?.labelKey).toBe(
      'teams.statuses.deactivatedByDirectory',
    );
    expect(getMemberStatusDisplay({ status: 'suspended', scimManaged: false })?.labelKey).toBe(
      'teams.statuses.suspended',
    );
    expect(getMemberStatusDisplay({ status: 'suspended', scimManaged: null })?.labelKey).toBe(
      'teams.statuses.suspended',
    );
  });

  it('reads the other statuses as before, managed or not', () => {
    expect(getMemberStatusDisplay({ status: 'accepted', scimManaged: true })?.labelKey).toBe(
      'teams.statuses.accepted',
    );
    expect(getMemberStatusDisplay({ status: 'invited', scimManaged: null })?.labelKey).toBe(
      'teams.statuses.invited',
    );
    expect(getMemberStatusDisplay({ status: null, scimManaged: true })).toBeNull();
  });
});
