import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useEndAllSessions } from '@skeleton/core-api';
import { useUserIdFromToken } from '@skeleton/core-store-oauth';
import { useTranslation } from '@skeleton/core-translations';
import {
  Button,
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@skeleton/web-components';

/**
 * Signs the user out of every device at once: a lost laptop, a shared computer. Every session
 * ends, this one included, so the browser goes through the sign-out afterwards.
 */
export const SessionsSection = () => {
  const navigate = useNavigate();
  const userId = useUserIdFromToken();
  const [open, setOpen] = useState(false);
  const { t } = useTranslation();

  const endAllSessions = useEndAllSessions({
    onSuccess: () => {
      setOpen(false);
      // This sign-in has ended with the others: `/logout` only has the portal session left to end
      // (its LogoutNavigationState)
      navigate('/logout', { state: { sessionEnded: true } });
    },
    onError: (error) => toast.error(error.error || t('account.sessions.signOutFailed')),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle size="lg">{t('account.sessions.title')}</CardTitle>
        <CardDescription>{t('account.sessions.description')}</CardDescription>
      </CardHeader>
      <CardFooter className="justify-end border-t">
        <Button type="button" variant="outline" onClick={() => setOpen(true)}>
          {t('account.sessions.signOutAllDevices')}
        </Button>
      </CardFooter>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>{t('account.sessions.dialog.title')}</DialogTitle>
          </DialogHeader>
          <DialogBody className="flex flex-col gap-4">
            <DialogDescription className="text-foreground">
              {t('account.sessions.dialog.description')}
            </DialogDescription>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              isLoading={endAllSessions.isPending}
              disabled={!userId}
              onClick={() => userId && endAllSessions.mutate(userId)}
            >
              {t('account.sessions.dialog.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
};
