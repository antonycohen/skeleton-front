import { ReactNode, useState } from 'react';
import {
  useGetScimGroupMappings,
  useUpdateScimGroupMapping,
} from '@skeleton/core-api';
import { MemberRole, ReadScimGroupMapping } from '@skeleton/core-api-models';
import { useTranslation } from '@skeleton/core-translations';
import {
  Alert,
  AlertDescription,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@skeleton/web-components';
import { CircleAlertIcon } from 'lucide-react';
import { toast } from 'sonner';
import { MemberRoleSelect } from '../../../components/member-role-select';
import { helpArticleUrl } from '../help-articles';
import { MapGroupToAdminModal } from '../modals/map-group-to-admin-modal';
import { SECURITY_CARD_ANCHORS } from '../security-card-anchors';
import { CardAnchorLink } from './card-anchor-link';

export type ScimGroupMappingsProps = {
  organizationId: string;
};

/**
 * The groups the directory pushed and the role each maps to, inside the SCIM card once provisioning
 * is on. Mapping to Admin goes through a confirmation; `-` deletes the mapping.
 */
export function ScimGroupMappings({ organizationId }: ScimGroupMappingsProps) {
  const { t, tNode } = useTranslation();
  const helpUrl = helpArticleUrl('scimGroupMapping');
  // The group the Admin confirmation is about, `null` while it is closed
  const [groupToAdmin, setGroupToAdmin] = useState<ReadScimGroupMapping | null>(null);

  const { data: groups, isLoading, error } = useGetScimGroupMappings({ organizationId });

  const updateMapping = useUpdateScimGroupMapping({
    onSuccess: (_, { role }) => {
      toast.success(
        role ? t('security.scim.groups.savedToast') : t('security.scim.groups.removedToast'),
      );
    },
    // The API is the gate: a change that would leave the workspace without an admin (409)
    // comes back with a message that says so. The select keeps showing the stored role.
    onError: (apiError) => toast.error(apiError.error),
  });

  const changeRole = (group: ReadScimGroupMapping, role: MemberRole | null) => {
    if (!group.groupId || role === group.role) return;
    if (role === 'admin') {
      setGroupToAdmin(group);
      return;
    }
    updateMapping.mutate({ organizationId, groupId: group.groupId, role });
  };

  const pendingGroupId = updateMapping.isPending
    ? updateMapping.variables?.groupId
    : undefined;

  return (
    <div className="flex flex-col gap-3 border-t pt-6">
      <div className="flex flex-col gap-1">
        <span className="title-md">{t('security.scim.groups.title')}</span>
        <span className="body text-muted-foreground">
          {tNode('security.scim.groups.description', {
            link: (chunks: ReactNode) => (
              <CardAnchorLink anchor={SECURITY_CARD_ANCHORS.ssoProvisioning}>
                {chunks}
              </CardAnchorLink>
            ),
          })}
        </span>
      </div>

      {error ? (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertDescription>
            {t('security.scim.groups.loadError', { error: error.error })}
          </AlertDescription>
        </Alert>
      ) : isLoading ? (
        <Skeleton className="h-20 w-full rounded-xl" />
      ) : !groups?.length ? (
        <p className="body text-muted-foreground">
          {tNode('security.scim.groups.empty')}
          {helpUrl && (
            <>
              {' '}
              <a
                href={helpUrl}
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-4"
              >
                {t('security.scim.groups.howToPush')}
              </a>
            </>
          )}
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('security.scim.groups.group')}</TableHead>
              <TableHead>{t('security.scim.groups.members')}</TableHead>
              <TableHead className="text-right">{t('teams.role')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {groups.map((group) => (
              <TableRow key={group.groupId}>
                <TableCell className="label">
                  {group.displayName ?? group.externalId ?? '-'}
                </TableCell>
                <TableCell>{group.memberCount ?? 0}</TableCell>
                <TableCell>
                  <div className="flex justify-end">
                    <MemberRoleSelect
                      allowNone
                      value={group.role}
                      onValueChange={(role) => changeRole(group, role)}
                      disabled={pendingGroupId === group.groupId}
                      aria-label={
                        group.displayName
                          ? t('security.scim.groups.roleOf', { group: group.displayName })
                          : t('security.scim.groups.roleOfUnnamed')
                      }
                    />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {groupToAdmin && (
        <MapGroupToAdminModal
          open
          onOpenChange={(open) => !open && setGroupToAdmin(null)}
          organizationId={organizationId}
          group={groupToAdmin}
        />
      )}
    </div>
  );
}
