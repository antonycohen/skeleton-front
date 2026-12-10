import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
} from '@skeleton/web-components';
import { Organization } from '@skeleton/core-api-models';
import { useTranslation } from '@skeleton/core-translations';
import { FormProvider } from 'react-hook-form';
import { CircleAlertIcon, InfoIcon, Trash } from 'lucide-react';
import { useDeleteOrganizationForm } from '../hooks/use-delete-organization-form';
import {
  formatDeletionDay,
  WORKSPACE_DELETION_CONFIRMATION_WORD,
  WORKSPACE_DELETION_DELAY_DAYS,
} from '../../../components/workspace-deletion/workspace-deletion-copy';

type DeleteOrganizationModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organization: Organization;
};

/**
 * Schedules a workspace's deletion, saying what really happens: the date, that the workspace stays usable and the
 * deletion can be cancelled until then, that support can provide an archive of its data first, what is deleted,
 * what is kept and why, and the subscription ending with its period. Not closable while the request runs.
 */
export const DeleteOrganizationModal = ({ open, onOpenChange, organization }: DeleteOrganizationModalProps) => {
  const { t, tIfKey, intl } = useTranslation();
  const { form, handleSubmit, isLoading, isConfirmationValid } = useDeleteOrganizationForm({
    organization,
    onSuccess: () => onOpenChange(false),
  });
  const rootError = form.formState.errors.root?.message;
  // The API's date once scheduled; before the request there is none, and no date is asserted
  const alreadyScheduled = !!organization.deleteAt;
  const when = organization.deleteAt
    ? t('userWorkspaces.delete.whenScheduled', { date: formatDeletionDay(intl, organization.deleteAt) })
    : t('userWorkspaces.delete.beforeRequest', { days: WORKSPACE_DELETION_DELAY_DAYS });

  const handleOpenChange = (next: boolean) => {
    if (!next && isLoading) {
      return;
    }
    if (!next) {
      form.reset();
    }
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{t('userWorkspaces.delete.title')}</DialogTitle>
        </DialogHeader>
        <FormProvider {...form}>
          <form onSubmit={handleSubmit} className="contents">
            <DialogBody className="flex flex-col gap-4">
              <p className="body">{when}</p>
              <p className="body">{t('userWorkspaces.delete.archiveFromSupport')}</p>

              {/* Destructive, not the warning of other confirmations: it wipes a whole workspace. */}
              <Alert variant="destructive">
                <CircleAlertIcon />
                <AlertTitle>{t('userWorkspaces.delete.deletedTitle')}</AlertTitle>
                <AlertDescription>
                  <ul className="ml-5 list-disc space-y-1">
                    <li>{t('userWorkspaces.delete.deletedAccess')}</li>
                    <li>{t('userWorkspaces.delete.deletedData')}</li>
                  </ul>
                </AlertDescription>
              </Alert>

              <div className="flex flex-col gap-1 rounded-lg border px-4 py-3">
                <p className="label">{t('userWorkspaces.delete.keptTitle')}</p>
                <p className="body text-muted-foreground">{t('userWorkspaces.delete.keptBody')}</p>
                <p className="body text-muted-foreground">{t('userWorkspaces.delete.subscription')}</p>
              </div>

              {/* Already scheduled: the date above, and where to cancel it; nothing to schedule again */}
              {!alreadyScheduled && (
                <div className="flex flex-col gap-2">
                  <label className="label" htmlFor="delete-workspace-confirmation">
                    {t('userWorkspaces.delete.confirmationLabel', { word: WORKSPACE_DELETION_CONFIRMATION_WORD })}
                  </label>
                  <Input
                    id="delete-workspace-confirmation"
                    {...form.register('confirmation')}
                    autoComplete="off"
                    disabled={isLoading}
                  />
                </div>
              )}

              {rootError && (
                <Alert variant="destructive">
                  <InfoIcon />
                  <AlertDescription>{tIfKey(rootError)}</AlertDescription>
                </Alert>
              )}
            </DialogBody>
            <DialogFooter>
              {alreadyScheduled ? (
                <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
                  {t('common.close')}
                </Button>
              ) : (
                <>
                  <Button type="button" variant="outline" disabled={isLoading} onClick={() => handleOpenChange(false)}>
                    {t('common.cancel')}
                  </Button>
                  <Button type="submit" variant="destructive" isLoading={isLoading} disabled={!isConfirmationValid}>
                    {t('userWorkspaces.delete.submit')}
                    <Trash className="ml-2 size-4" />
                  </Button>
                </>
              )}
            </DialogFooter>
          </form>
        </FormProvider>
      </DialogContent>
    </Dialog>
  );
};
