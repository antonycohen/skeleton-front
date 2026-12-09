import { useId, useState } from 'react';
import { useUpdateOrganizationTermsExemption } from '@skeleton/core-api';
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
  Label,
  Textarea,
} from '@skeleton/web-components';
import { CircleAlertIcon } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from '@skeleton/core-translations';

const REASON_MAX_LENGTH = 500;

type OrganizationTermsExemptionModalProps = {
  onClose: () => void;
  organizationId: string;
  /** The state being confirmed: `true` hides the prompt, `false` shows it again. */
  exempt: boolean;
  /** The reason on record, offered again when the exemption is set. */
  currentReason: string | null | undefined;
};

/**
 * Confirms setting or clearing a workspace's exemption from the terms prompt, with an optional reason
 * (a contract reference). Back office only: the API refuses anyone but a super admin, and records who
 * and when. It cannot be closed while the change is being saved.
 */
export const OrganizationTermsExemptionModal = ({
  onClose,
  organizationId,
  exempt,
  currentReason,
}: OrganizationTermsExemptionModalProps) => {
  const { t, tIfKey } = useTranslation();
  const reasonId = useId();
  const [reason, setReason] = useState(exempt ? (currentReason ?? '') : '');

  const update = useUpdateOrganizationTermsExemption({
    onSuccess: () => {
      toast.success(
        exempt
          ? t('adminOrganizations.terms.exemptionModal.hidden')
          : t('adminOrganizations.terms.exemptionModal.shown'),
      );
      onClose();
    },
  });
  const pending = update.isPending;

  const handleOpenChange = (open: boolean) => {
    if (!open && !pending) {
      onClose();
    }
  };

  const refusal = update.error
    ? tIfKey(update.error.error || update.error.message) || t('adminOrganizations.terms.exemptionModal.saveFailed')
    : null;
  // Measured as it is sent: the mutation trims the reason, so trailing spaces or a newline never count
  const tooLong = reason.trim().length > REASON_MAX_LENGTH;

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent
        size="sm"
        showCloseButton={!pending}
        onEscapeKeyDown={(event) => pending && event.preventDefault()}
        onInteractOutside={(event) => pending && event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>
            {exempt
              ? t('adminOrganizations.terms.exemptionModal.hideTitle')
              : t('adminOrganizations.terms.exemptionModal.showTitle')}
          </DialogTitle>
          <DialogDescription className="text-foreground">
            {exempt
              ? t('adminOrganizations.terms.exemptionModal.hideDescription')
              : t('adminOrganizations.terms.exemptionModal.showDescription')}
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor={reasonId}>{t('adminOrganizations.terms.exemptionModal.reason')}</Label>
            <Textarea
              id={reasonId}
              value={reason}
              disabled={pending}
              placeholder={
                exempt
                  ? t('adminOrganizations.terms.exemptionModal.hidePlaceholder')
                  : t('adminOrganizations.terms.exemptionModal.showPlaceholder')
              }
              aria-invalid={tooLong}
              onChange={(event) => setReason(event.target.value)}
            />
            {tooLong && (
              <span className="body-sm text-destructive">
                {t('adminOrganizations.terms.exemptionModal.reasonTooLong', { max: REASON_MAX_LENGTH })}
              </span>
            )}
          </div>
          {refusal && (
            <Alert variant="destructive">
              <CircleAlertIcon />
              <AlertDescription>{refusal}</AlertDescription>
            </Alert>
          )}
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={pending} onClick={() => handleOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button
            type="button"
            disabled={tooLong}
            isLoading={pending}
            onClick={() => update.mutate({ organizationId, exempt, reason })}
          >
            {exempt ? t('adminOrganizations.terms.exemptionModal.hide') : t('adminOrganizations.terms.exemptionModal.show')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
