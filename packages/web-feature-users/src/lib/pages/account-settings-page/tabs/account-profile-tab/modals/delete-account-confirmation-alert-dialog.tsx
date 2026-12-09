import { ReactNode, useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Input,
} from '@skeleton/web-components';
import { useTranslation } from '@skeleton/core-translations';
import {
  ACCOUNT_DELETION_CONFIRMATION_WORD,
  expectedDeletionDate,
  formatDeletionDay,
  formatDeletionTime,
} from '../../../../shared/account-deletion-copy';

type DeleteAccountConfirmationAlertDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  isLoading?: boolean;
  /**
   * The date the API answered once the deletion is scheduled: the dialog then says what happened, and
   * its one button signs this browser out (`onSignOut`), the API having ended every session already.
   */
  scheduledDeleteAt?: string | null;
  onSignOut: () => void;
};

/**
 * Confirms the deletion of the person's own account, stating its real timeline (signed out now, deleted on the
 * date, cancelled by a sign-in before it, erased after), then, once the API answered, what happened.
 */
export const DeleteAccountConfirmationAlertDialog = ({
  open,
  onOpenChange,
  onConfirm,
  isLoading,
  scheduledDeleteAt,
  onSignOut,
}: DeleteAccountConfirmationAlertDialogProps) => {
  const [confirmationInput, setConfirmationInput] = useState('');
  const { t, tNode, intl } = useTranslation();

  const isConfirmationValid = confirmationInput === ACCOUNT_DELETION_CONFIRMATION_WORD;

  const handleConfirm = (event: React.MouseEvent) => {
    // The dialog stays open: once scheduled, it says what happened
    event.preventDefault();
    if (isConfirmationValid) {
      onConfirm();
    }
  };

  const handleOpenChange = (newOpen: boolean) => {
    if (scheduledDeleteAt) {
      // Signed out already on the API: closing the dialog signs this browser out too
      if (!newOpen) onSignOut();
      return;
    }
    // While the request runs, Escape does not close it: once scheduled, the dialog must be there to say
    // so and sign this browser out (the API ends every session)
    if (!newOpen && isLoading) return;
    if (!newOpen) {
      setConfirmationInput('');
    }
    onOpenChange(newOpen);
  };

  if (scheduledDeleteAt) {
    return (
      <AlertDialog open={open} onOpenChange={handleOpenChange}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('account.deleteAccount.scheduled.title')}</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 body">
                <p>
                  {t('account.deleteAccount.scheduled.deletedOn', {
                    date: formatDeletionDay(intl, scheduledDeleteAt),
                    time: formatDeletionTime(intl, scheduledDeleteAt),
                  })}
                </p>
                <p>{t('account.deleteAccount.scheduled.signedOut')}</p>
                <p>{t('account.deleteAccount.scheduled.cancelBySigningIn')}</p>
                <p>{t('account.deleteAccount.scheduled.emailSent')}</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            {/* Closes the dialog: its closing signs this browser out (handleOpenChange), once */}
            <AlertDialogAction>{t('common.continue')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    );
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <span className="text-destructive">{t('account.deleteAccount.dialog.title')}</span>
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-4">
              <p>{t('account.deleteAccount.dialog.intro')}</p>
              <ul className="list-disc list-inside space-y-1 body">
                <li>{t('account.deleteAccount.dialog.signedOutNow')}</li>
                <li>
                  {t('account.deleteAccount.dialog.deletedOn', {
                    date: formatDeletionDay(intl, expectedDeletionDate()),
                  })}
                </li>
                <li>{t('account.deleteAccount.dialog.cancelBySigningIn')}</li>
                <li>{t('account.deleteAccount.dialog.erasedAfter')}</li>
                <li>{t('account.deleteAccount.dialog.workspaceContent')}</li>
              </ul>
              <div className="pt-2">
                <p className="mb-2">
                  {tNode('account.deleteAccount.dialog.typeToConfirm', {
                    text: ACCOUNT_DELETION_CONFIRMATION_WORD,
                    b: (chunks: ReactNode) => <span className="font-semibold">{chunks}</span>,
                  })}
                </p>
                <Input
                  value={confirmationInput}
                  onChange={(e) => setConfirmationInput(e.target.value)}
                  placeholder={ACCOUNT_DELETION_CONFIRMATION_WORD}
                  autoComplete="off"
                  aria-label={ACCOUNT_DELETION_CONFIRMATION_WORD}
                />
              </div>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading}>{t('common.cancel')}</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            disabled={!isConfirmationValid || isLoading}
            className="bg-destructive text-white hover:bg-destructive/90"
          >
            {isLoading ? t('account.deleteAccount.dialog.deleting') : t('account.deleteAccount.dialog.confirm')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
