import { OrganizationMember } from '@skeleton/core-api-models';
import type { DotStatusVariant } from '@skeleton/web-components';

export type MemberDirectoryState = Pick<
  OrganizationMember,
  'scimManaged' | 'roleManaged' | 'status'
>;

/** Translation keys of why a row action is unavailable while the directory manages the member. */
export const MANAGED_BY_DIRECTORY_REASON = 'teams.directory.managedReason';
export const ROLE_SET_BY_DIRECTORY_REASON = 'teams.directory.roleSetReason';

/** Why each row action is unavailable (a translation key), `null` when it is available. */
export type MemberActionRestrictions = {
  /** Which of suspend or unsuspend the row offers, given the member's status. */
  suspension: 'suspend' | 'unsuspend';
  suspensionDisabledReason: string | null;
  removeDisabledReason: string | null;
  changeRoleDisabledReason: string | null;
};

/**
 * What the directory leaves an admin to do with a member. While SCIM is switched on, the directory
 * owns the life cycle of the members it manages (suspend, unsuspend, remove happen in the identity
 * provider), and a group mapping owns the role of the members it covers. Both flags outlive the
 * switch (a SCIM record, a mapped group), but the API only refuses (409) while it is on: switched
 * off, nothing is restricted. `null` flags (a viewer who may not read the SCIM settings) restrict
 * nothing either: the API remains the gate.
 */
export const getMemberActionRestrictions = (
  { scimManaged, roleManaged, status }: MemberDirectoryState,
  /** The workspace's stored SCIM switch (`organization.scimStatus === 'enabled'`). */
  scimEnabled: boolean,
): MemberActionRestrictions => {
  const lifeCycleReason = scimEnabled && scimManaged ? MANAGED_BY_DIRECTORY_REASON : null;
  return {
    suspension: status === 'suspended' ? 'unsuspend' : 'suspend',
    suspensionDisabledReason: lifeCycleReason,
    removeDisabledReason: lifeCycleReason,
    changeRoleDisabledReason:
      scimEnabled && roleManaged ? ROLE_SET_BY_DIRECTORY_REASON : null,
  };
};

export type MemberStatusDisplay = {
  /** Translation key of the label, or the raw status when the app does not know it. */
  labelKey: string;
  dot: DotStatusVariant;
};

const STATUS_DISPLAYS: Record<string, MemberStatusDisplay> = {
  accepted: { labelKey: 'teams.statuses.accepted', dot: 'green' },
  invited: { labelKey: 'teams.statuses.invited', dot: 'yellow' },
  suspended: { labelKey: 'teams.statuses.suspended', dot: 'red' },
};

/**
 * How a member's status reads. A member the directory deactivated is `suspended` for the API, like
 * one an admin suspended by hand, but only the directory can bring them back: they read
 * *Deactivated by directory*.
 */
export const getMemberStatusDisplay = ({
  status,
  scimManaged,
}: Pick<OrganizationMember, 'status' | 'scimManaged'>): MemberStatusDisplay | null => {
  if (!status) return null;
  if (status === 'suspended' && scimManaged) {
    return { labelKey: 'teams.statuses.deactivatedByDirectory', dot: 'neutral' };
  }
  return STATUS_DISPLAYS[status] ?? { labelKey: status.toLowerCase(), dot: 'neutral' };
};
