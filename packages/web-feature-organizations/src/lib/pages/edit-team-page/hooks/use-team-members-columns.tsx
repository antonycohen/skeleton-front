import {OrganizationMember} from '@skeleton/core-api-models';
import {Avatar, AvatarFallback, AvatarImage, Badge, DotStatus, Tooltip, TooltipContent, TooltipTrigger} from '@skeleton/web-components';
import {CollectionColumnHeader, CollectionRowActions, type CollectionColumnDef} from '@skeleton/web-collection';
import {format} from 'date-fns';
import {IconBan, IconCircleCheck, IconKey, IconShieldCheck, IconShieldOff} from '@tabler/icons-react';
import {FolderSyncIcon, Trash, UserCog} from "lucide-react";
import {useTranslation} from '@skeleton/core-translations';
import {getMemberActionRestrictions, getMemberStatusDisplay} from '../member-directory-state';

const roleVariants: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  ADMIN: 'default',
  MEMBER: 'secondary',
  OWNER: 'default',
  VIEWER: 'secondary',
  EDITOR: 'secondary',
};

const mfaVariants: Record<'on' | 'off', 'success' | 'warning'> = {
  on: 'success',
  off: 'warning',
};

const roleLabelKeys: Record<string, string> = {
  admin: 'teams.roles.admin',
  editor: 'teams.roles.editor',
  viewer: 'teams.roles.viewer',
};

export function SsoLinkedCell({ member }: { member: Pick<OrganizationMember, 'ssoLinked'> }) {
  if (!member.ssoLinked) return <span>-</span>;
  return (
    <Badge variant="important">
      <IconKey />
      SSO
    </Badge>
  );
}

export function MemberStatusCell({ member }: { member: Pick<OrganizationMember, 'status' | 'scimManaged'> }) {
  const { tIfKey } = useTranslation();
  const display = getMemberStatusDisplay(member);
  if (!display) return <span>-</span>;
  return (
    <div className="flex items-center gap-1.5 bg-muted px-2 py-0.5 rounded-md w-fit">
      <DotStatus variant={display.dot} />
      <span className="label-sm">{tIfKey(display.labelKey)}</span>
    </div>
  );
}

export function DirectoryManagedCell({ member }: { member: Pick<OrganizationMember, 'scimManaged'> }) {
  const { t } = useTranslation();
  if (!member.scimManaged) return <span>-</span>;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant="outline">
          <FolderSyncIcon />
          {t('teams.directory.badge')}
        </Badge>
      </TooltipTrigger>
      <TooltipContent>{t('teams.directory.tooltip')}</TooltipContent>
    </Tooltip>
  );
}

type UseTeamMembersColumnsOptions = {
  organizationId: string;
  /**
   * The workspace's stored SCIM switch. Only while it is on does the directory own its members'
   * life cycle and mapped roles; the Directory badge and status label show regardless.
   */
  scimEnabled?: boolean;
  onChangeRole?: (member: OrganizationMember) => void;
  onSuspendMember?: (member: OrganizationMember) => void;
  onUnsuspendMember?: (member: OrganizationMember) => void;
  onRemoveMember?: (member: OrganizationMember) => void;
};

export function useTeamMembersColumns(
  options: UseTeamMembersColumnsOptions,
): CollectionColumnDef<OrganizationMember>[] {
  const { t } = useTranslation();
  const { scimEnabled = false, onChangeRole, onSuspendMember, onUnsuspendMember, onRemoveMember } = options;

  return [
    {
      id: 'email',
      accessorKey: 'email',
      header: ({ column }) => (
        <CollectionColumnHeader column={column} title={t('teams.columns.member')} />
      ),
      cell: ({ row }) => {
        const { email, user } = row.original;
        const { firstName, lastName } = user || row.original;
        const fullName = firstName || lastName
          ? `${firstName ?? ''} ${lastName ?? ''}`.trim()
          : null;
        const initials = fullName
          ? fullName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
          : email?.slice(0, 2).toUpperCase() ?? '??';

        return (
          <div className="flex items-center gap-2">
            <Avatar className="size-6">
              <AvatarImage src={user?.profileImage?.url ?? undefined} />
              <AvatarFallback className="body-sm">{initials}</AvatarFallback>
            </Avatar>
            <div className="flex flex-col">
              <span className="body">{fullName ?? email}</span>
              {fullName && (
                <span className="body-sm text-muted-foreground">{email}</span>
              )}
            </div>
          </div>
        );
      },
      meta: { className: 'min-w-[200px]' },
    },
    {
      accessorKey: 'role',
      header: ({ column }) => (
        <CollectionColumnHeader column={column} title={t('teams.role')} />
      ),
      cell: ({ row }) => {
        const role = row.original.role;
        if (!role) return <span>-</span>;
        const roleLabelKey = roleLabelKeys[role.toLowerCase()];
        return (
          <Badge variant={roleVariants[role] ?? 'secondary'} className="capitalize">
            {roleLabelKey ? t(roleLabelKey) : role.toLowerCase()}
          </Badge>
        );
      },
      filterFn: 'equals',
      enableSorting: true,
    },
    {
      accessorKey: 'status',
      header: ({ column }) => (
        <CollectionColumnHeader column={column} title={t('teams.status')} />
      ),
      // A member the directory deactivated is `suspended` for the API: `scimManaged` tells them apart
      cell: ({ row }) => <MemberStatusCell member={row.original} />,
      filterFn: 'equals',
      enableSorting: true,
    },
    {
      accessorKey: 'createdAt',
      header: ({ column }) => (
        <CollectionColumnHeader column={column} title={t('teams.columns.joined')} />
      ),
      cell: ({ row }) => (
        <div className="body">
          {row.getValue('createdAt')
            ? format(row.getValue('createdAt'), 'dd/MM/yyyy')
            : '-'}
        </div>
      ),
      enableSorting: true,
    },
    {
      accessorKey: 'mfaEnabled',
      header: () => <span>2FA</span>,
      // The API fills this only for active admins of the workspace; everyone else gets null.
      cell: ({ row }) => {
        const { mfaEnabled, status } = row.original;
        if (mfaEnabled == null || status === 'invited') return <span>-</span>;
        return mfaEnabled ? (
          <Badge variant={mfaVariants.on}>
            <IconShieldCheck />
            {t('teams.mfa.on')}
          </Badge>
        ) : (
          <Badge variant={mfaVariants.off}>
            <IconShieldOff />
            {t('teams.mfa.off')}
          </Badge>
        );
      },
      enableSorting: false,
    },
    {
      accessorKey: 'ssoLinked',
      header: () => <span>SSO</span>,
      // Filled by the API for the workspace's admins only (null otherwise). A member who never
      // signed in through the connection has no badge: false says nothing about how they sign in.
      cell: ({ row }) => <SsoLinkedCell member={row.original} />,
      enableSorting: false,
    },
    {
      accessorKey: 'scimManaged',
      header: () => <span>{t('teams.directory.column')}</span>,
      // Filled by the API for viewers who may read the SCIM settings (null otherwise)
      cell: ({ row }) => <DirectoryManagedCell member={row.original} />,
      enableSorting: false,
    },
    {
      id: 'actions',
      header: () => <div className="text-right">{t('common.actions')}</div>,
      cell: ({ row }) => {
        const restrictions = getMemberActionRestrictions(row.original, scimEnabled);
        const reason = (key: string | null) => (key ? t(key) : null);

        return <div className="flex items-center justify-end gap-1">
          <CollectionRowActions
            row={row}
            actions={[
              {
                label: t('teams.actions.changeRole'),
                icon: UserCog,
                disabledReason: reason(restrictions.changeRoleDisabledReason),
                onClick: (member: OrganizationMember) => {
                  onChangeRole?.(member);
                },
              },
              restrictions.suspension === 'unsuspend'
                ? {
                    label: t('teams.actions.restoreAccess'),
                    icon: IconCircleCheck,
                    disabledReason: reason(restrictions.suspensionDisabledReason),
                    onClick: (member: OrganizationMember) => {
                      onUnsuspendMember?.(member);
                    },
                  }
                : {
                    label: t('teams.actions.suspendAccess'),
                    icon: IconBan,
                    disabledReason: reason(restrictions.suspensionDisabledReason),
                    onClick: (member: OrganizationMember) => {
                      onSuspendMember?.(member);
                    },
                  },
              {
                label: t('teams.actions.removeFromWorkspace'),
                icon: Trash,
                group: 'danger',
                variant: 'destructive',
                disabledReason: reason(restrictions.removeDisabledReason),
                onClick: (member: OrganizationMember) => {
                  onRemoveMember?.(member);
                },
              },
            ]}
          />
        </div>
      }
    },
  ];
}
