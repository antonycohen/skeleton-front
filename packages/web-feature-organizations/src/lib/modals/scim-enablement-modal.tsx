import { useUpdateScimEnablement } from '@skeleton/core-api';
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

type ScimEnablementModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  /** The state being confirmed: `true` switches SCIM provisioning on, `false` switches it off. */
  enabled: boolean;
};

/**
 * Confirms switching SCIM provisioning on or off. Surface-agnostic (no workspace hooks, the
 * workspace comes in as `organizationId`), like `MfaRequirementModal`.
 */
export const ScimEnablementModal = ({
  open,
  onOpenChange,
  organizationId,
  enabled,
}: ScimEnablementModalProps) => {
  const { t } = useTranslation();
  const updateEnablement = useUpdateScimEnablement({
    onSuccess: () => {
      toast.success(
        enabled ? t('security.scimModal.enabledToast') : t('security.scimModal.disabledToast'),
      );
      onOpenChange(false);
    },
  });

  // The API is the gate: 409 names the prerequisite that is missing. The dialog stays open with
  // that message rather than closing on a toast.
  const refusal = updateEnablement.error?.error ?? null;
  const isSwitching = updateEnablement.isPending;

  return (
    // Held open while the switch is applied, so that its outcome (toast or refusal) is what the admin sees
    <Dialog open={open} onOpenChange={(next) => (next || !isSwitching) && onOpenChange(next)}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>
            {enabled ? t('security.scimModal.enableTitle') : t('security.scimModal.disableTitle')}
          </DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-4">
          <DialogDescription className="text-foreground">
            {enabled
              ? t('security.scimModal.enableDescription')
              : t('security.scimModal.disableDescription')}
          </DialogDescription>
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
            disabled={isSwitching}
            onClick={() => onOpenChange(false)}
          >
            {t('common.cancel')}
          </Button>
          <Button
            type="button"
            variant={enabled ? 'default' : 'destructive'}
            onClick={() => updateEnablement.mutate({ organizationId, enabled })}
            isLoading={isSwitching}
          >
            {enabled ? t('security.scimModal.enableConfirm') : t('security.scimModal.disableConfirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
