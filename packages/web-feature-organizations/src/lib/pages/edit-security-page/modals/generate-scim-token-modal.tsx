import { useEffect, useState } from 'react';
import { useCreateScimToken } from '@skeleton/core-api';
import { useTranslation } from '@skeleton/core-translations';
import {
  Alert,
  AlertDescription,
  Button,
  Checkbox,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Label,
} from '@skeleton/web-components';
import { CircleAlertIcon } from 'lucide-react';
import {
  SecretField,
  ShownOnceWarning,
} from '../../../components/shown-once-secret';

export type GenerateScimTokenModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
};

/**
 * Generates a SCIM token and shows its value, once. The value lives in this dialog's state and
 * nowhere else: the mutation is reset when the dialog closes (and `useCreateScimToken` never writes
 * it into a cache), so it is gone as soon as the admin confirms having saved it. Until they do, the
 * dialog cannot be closed; nor while the token is being generated, since closing then would create a
 * token whose value nobody ever sees, holding one of the workspace's two slots until revoked.
 */
export const GenerateScimTokenModal = ({
  open,
  onOpenChange,
  organizationId,
}: GenerateScimTokenModalProps) => {
  const { t } = useTranslation();
  const [token, setToken] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const createToken = useCreateScimToken({
    onSuccess: (created) => setToken(created.token ?? null),
  });
  const { reset } = createToken;

  // Unmounted without passing through `close` (the page went away): the mutation's copy goes too.
  useEffect(() => reset, [reset]);

  const isShowingToken = token !== null;
  const canClose = !createToken.isPending && (!isShowingToken || saved);

  const close = () => {
    setToken(null);
    setSaved(false);
    reset();
    onOpenChange(false);
  };

  const handleOpenChange = (next: boolean) => {
    if (next) {
      onOpenChange(true);
    } else if (canClose) {
      close();
    }
  };

  // 409 once two tokens exist: the message says to revoke one first.
  const refusal = createToken.error?.error ?? null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        // While the token shows, the gated button below is the one way out.
        showCloseButton={!isShowingToken}
        onEscapeKeyDown={(event) => !canClose && event.preventDefault()}
        onInteractOutside={(event) => !canClose && event.preventDefault()}
      >
        {isShowingToken ? (
          <>
            <DialogHeader>
              <DialogTitle>{t('security.scim.generate.createdTitle')}</DialogTitle>
              <DialogDescription>{t('security.scim.generate.createdDescription')}</DialogDescription>
            </DialogHeader>
            <DialogBody className="flex flex-col gap-4">
              <ShownOnceWarning title={t('security.scim.generate.shownOnce')}>
                {t('security.scim.generate.copyNow')}
              </ShownOnceWarning>

              <SecretField
                value={token}
                ariaLabel={t('security.scim.generate.tokenLabel')}
                toastMessage={t('security.scim.generate.copied')}
              />

              <div className="flex items-center gap-2">
                <Checkbox
                  id="scim-token-saved"
                  checked={saved}
                  onCheckedChange={(checked) => setSaved(checked === true)}
                />
                <Label htmlFor="scim-token-saved">
                  {t('security.scim.generate.savedConfirmation')}
                </Label>
              </div>
            </DialogBody>
            <DialogFooter>
              <Button type="button" disabled={!saved} onClick={close}>
                {t('common.close')}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{t('security.scim.generate.title')}</DialogTitle>
              <DialogDescription>{t('security.scim.generate.description')}</DialogDescription>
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
                disabled={createToken.isPending}
                onClick={close}
              >
                {t('common.cancel')}
              </Button>
              <Button
                type="button"
                onClick={() => createToken.mutate({ organizationId })}
                isLoading={createToken.isPending}
              >
                {t('security.scim.tokens.generate')}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
