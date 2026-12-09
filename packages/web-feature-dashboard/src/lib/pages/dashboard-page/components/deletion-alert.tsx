import {CircleAlertIcon} from 'lucide-react';
import {Alert, AlertAction, AlertDescription, AlertTitle, Button} from '@skeleton/web-components';
import {useTranslation} from '@skeleton/core-translations';

interface DeletionAlertProps {
  deleteAt: string;
  isPending: boolean;
  onCancelDeletion: () => void;
}

/**
 * A workspace whose deletion is pending: when, that it stays usable until then, that support can provide an
 * archive of its data (staff produce it from the back office), and how to cancel. It says what the deletion
 * modal says (`userWorkspaces.delete.*`), with the same date format.
 */
export function DeletionAlert({deleteAt, isPending, onCancelDeletion}: DeletionAlertProps) {
  const {t, intl} = useTranslation();
  return (
    <Alert variant="destructive">
      <CircleAlertIcon />
      <AlertTitle>{t('dashboard.deletionAlert.title')}</AlertTitle>
      <AlertDescription>
        <p>
          {t('dashboard.deletionAlert.description', {
            date: intl.formatDate(new Date(deleteAt), {year: 'numeric', month: 'long', day: 'numeric'}),
          })}{' '}
          {t('userWorkspaces.delete.archiveFromSupport')}
        </p>
      </AlertDescription>
      <AlertAction>
        <Button variant="outline" size="sm" disabled={isPending} onClick={onCancelDeletion}>
          {t('dashboard.deletionAlert.cancel')}
        </Button>
      </AlertAction>
    </Alert>
  );
}
