import { useTranslation } from '@skeleton/core-translations';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@skeleton/web-components';

export type RevokeScimTokenModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** How the admin tells this token apart: its creation date. */
  createdOn: string;
  /** The identity provider is not calling with it any more, as far as the API has seen. */
  isUnused: boolean;
  isRevoking?: boolean;
  onConfirm: () => void;
};

export const RevokeScimTokenModal = ({
  open,
  onOpenChange,
  createdOn,
  isUnused,
  isRevoking,
  onConfirm,
}: RevokeScimTokenModalProps) => {
  const { t } = useTranslation();
  return (
    // Held open while revoking, so that the toast is the outcome the admin sees
    <Dialog open={open} onOpenChange={(next) => (next || !isRevoking) && onOpenChange(next)}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{t('security.scim.revoke.title', { date: createdOn })}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <DialogDescription className="text-foreground">
            {isUnused
              ? t('security.scim.revoke.unusedDescription')
              : t('security.scim.revoke.description')}
          </DialogDescription>
        </DialogBody>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={isRevoking}
            onClick={() => onOpenChange(false)}
          >
            {t('common.cancel')}
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={onConfirm}
            isLoading={isRevoking}
          >
            {t('security.scim.revoke.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
