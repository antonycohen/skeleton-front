import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Alert,
  AlertDescription,
  AlertTitle,
} from '@skeleton/web-components';
import type { ReadUser } from '@skeleton/core-api-models';
import { useLiftUserSignInBlock } from '@skeleton/core-api';
import { useTranslation } from '@skeleton/core-translations';
import { TriangleAlertIcon } from 'lucide-react';
import { toast } from 'sonner';

type LiftUserSignInBlockModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: ReadUser;
  /** The workspace whose directory blocked the account: its name, else its id. */
  blockedByLabel: string;
};

export const LiftUserSignInBlockModal = ({
  open,
  onOpenChange,
  user,
  blockedByLabel,
}: LiftUserSignInBlockModalProps) => {
  const { t } = useTranslation();
  const liftBlock = useLiftUserSignInBlock({
    onSuccess: () => {
      toast.success(t('adminUsers.liftSignInBlock.success'));
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error(error.message || t('adminUsers.liftSignInBlock.failure'));
    },
  });

  const isLifting = liftBlock.isPending;

  const handleLift = () => {
    if (!user.id) return;
    liftBlock.mutate({ userId: user.id });
  };

  return (
    // Held open while lifting, so that the toast is the outcome the operator sees
    <Dialog open={open} onOpenChange={(next) => (next || !isLifting) && onOpenChange(next)}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{t('adminUsers.liftSignInBlock.title')}</DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-4">
          <Alert variant="warning">
            <TriangleAlertIcon />
            <AlertTitle>{t('adminUsers.liftSignInBlock.user', { user: user.email ?? user.id })}</AlertTitle>
            <AlertDescription>
              {t('adminUsers.liftSignInBlock.warning', { workspace: blockedByLabel })}
            </AlertDescription>
          </Alert>
        </DialogBody>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={isLifting}
            onClick={() => onOpenChange(false)}
          >
            {t('common.cancel')}
          </Button>
          <Button type="button" variant="destructive" onClick={handleLift} isLoading={isLifting}>
            {t('adminUsers.signInBlock.lift')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
