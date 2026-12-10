import { useUpdateScimGroupMapping } from '@skeleton/core-api';
import { ReadScimGroupMapping } from '@skeleton/core-api-models';
import { useTranslation } from '@skeleton/core-translations';
import {
  Alert,
  AlertDescription,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@skeleton/web-components';
import { CircleAlertIcon } from 'lucide-react';
import { toast } from 'sonner';

export type MapGroupToAdminModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  group: ReadScimGroupMapping;
};

/**
 * Confirms mapping a directory group to Admin, which the API only accepts with `confirmAdmin`: every
 * member of the group, today's and tomorrow's, becomes an admin of the workspace.
 */
export const MapGroupToAdminModal = ({
  open,
  onOpenChange,
  organizationId,
  group,
}: MapGroupToAdminModalProps) => {
  const { t } = useTranslation();
  const groupName = group.displayName ?? null;
  const updateMapping = useUpdateScimGroupMapping({
    onSuccess: () => {
      toast.success(
        groupName
          ? t('security.scim.mapAdmin.successToast', { group: groupName })
          : t('security.scim.mapAdmin.successToastUnnamed'),
      );
      onOpenChange(false);
    },
  });

  // The API's refusal (e.g. 409, no admin left) stays in the dialog rather than closing on a toast
  const refusal = updateMapping.error?.error ?? null;
  const isMapping = updateMapping.isPending;
  const memberCount = group.memberCount ?? 0;

  return (
    // Held open while the mapping is applied, so that its outcome is what the admin sees
    <Dialog open={open} onOpenChange={(next) => (next || !isMapping) && onOpenChange(next)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {groupName
              ? t('security.scim.mapAdmin.title', { group: groupName })
              : t('security.scim.mapAdmin.titleUnnamed')}
          </DialogTitle>
          <DialogDescription>
            {t('security.scim.mapAdmin.description', { count: memberCount })}
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-4">
          {refusal && (
            <Alert variant="destructive">
              <CircleAlertIcon />
              <AlertDescription>{refusal}</AlertDescription>
            </Alert>
          )}
        </DialogBody>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={isMapping}
            onClick={() => onOpenChange(false)}
          >
            {t('common.cancel')}
          </Button>
          <Button
            type="button"
            onClick={() =>
              group.groupId &&
              updateMapping.mutate({
                organizationId,
                groupId: group.groupId,
                role: 'admin',
                confirmAdmin: true,
              })
            }
            isLoading={isMapping}
          >
            {t('security.scim.mapAdmin.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
