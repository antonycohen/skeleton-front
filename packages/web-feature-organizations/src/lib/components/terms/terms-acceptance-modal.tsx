import { useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDownIcon, CircleAlertIcon } from 'lucide-react';
import { toast } from 'sonner';
import { useAcceptOrganizationTerms, useGetOrganizationTerms } from '@skeleton/core-api';
import { ReadOrganizationTerms } from '@skeleton/core-api-models';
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Label,
} from '@skeleton/web-components';
import { shownVersions, TermsDocumentList } from './terms-documents';

export type TermsAcceptanceModalProps = {
  organizationId: string;
  organizationName: string | null | undefined;
  terms: ReadOrganizationTerms;
  /** The person's other workspaces, the way out when they do not want to accept now. */
  otherWorkspaces: { id: string; name: string }[];
};

/**
 * Asks a member of the workspace (admin, editor or viewer alike) to accept the current Terms of
 * Service, DPA and Privacy Policy for the workspace. It cannot be closed: no corner
 * cross, Escape and clicks outside do nothing. The ways out are signing out and, for someone with
 * other workspaces, switching to one.
 * Accepting replaces the workspace's cached `terms`, and the gate that mounts this dialog lets it go.
 */
export const TermsAcceptanceModal = ({
  organizationId,
  organizationName,
  terms,
  otherWorkspaces,
}: TermsAcceptanceModalProps) => {
  const { t, tIfKey } = useTranslation();
  const navigate = useNavigate();
  const checkboxId = useId();
  // The tick holds for the versions it was given on. Documents that change under the dialog (read again when the
  // window is focused again, or after a 409) untick it: nothing is accepted that was not ticked as shown
  const versionsKey = JSON.stringify(shownVersions(terms.documents));
  const [agreedTo, setAgreedTo] = useState<string | null>(null);
  const [outdated, setOutdated] = useState(false);
  const agreed = agreedTo === versionsKey;
  const changedSinceTicked = agreedTo !== null && !agreed;

  const accept = useAcceptOrganizationTerms({
    onSuccess: () => toast.success(t('workspaces.terms.prompt.accepted')),
    onError: (error) => {
      if (error.httpCode === 409) {
        // The current versions are being read again: the member agrees to those, not to what they read
        setOutdated(true);
        setAgreedTo(null);
      }
    },
  });

  // The documents being read again (after a 409, or a refocus): nothing is agreed to nor accepted against the
  // versions shown before; the same cache entry as the gate's, so no request of its own
  const { isFetching: refreshing } = useGetOrganizationTerms(organizationId);

  const workspace = organizationName || t('workspaces.terms.prompt.thisWorkspace');
  const pending = accept.isPending;
  const failure = accept.error && accept.error.httpCode !== 409
    ? tIfKey(accept.error.error) || t('workspaces.terms.prompt.failed')
    : null;

  const handleAccept = () => {
    setOutdated(false);
    accept.mutate({ organizationId, documents: shownVersions(terms.documents) });
  };

  return (
    // Nothing closes it from here: the gate unmounts it once the terms are accepted
    <Dialog open onOpenChange={() => undefined}>
      <DialogContent
        size="md"
        showCloseButton={false}
        onEscapeKeyDown={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{t('workspaces.terms.prompt.title')}</DialogTitle>
          <DialogDescription>{t('workspaces.terms.prompt.description', { workspace })}</DialogDescription>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-6">
          <TermsDocumentList documents={terms.documents} />

          <div className="flex items-start gap-3">
            <Checkbox
              id={checkboxId}
              checked={agreed}
              disabled={pending || refreshing}
              onCheckedChange={(checked) => setAgreedTo(checked === true ? versionsKey : null)}
            />
            <Label htmlFor={checkboxId} className="body leading-snug">
              {t('workspaces.terms.prompt.checkbox', { workspace })}
            </Label>
          </div>

          {(outdated || changedSinceTicked) && (
            <Alert variant="important">
              <CircleAlertIcon />
              <AlertDescription>{t('workspaces.terms.prompt.outdated')}</AlertDescription>
            </Alert>
          )}
          {failure && (
            <Alert variant="destructive">
              <CircleAlertIcon />
              <AlertDescription>{failure}</AlertDescription>
            </Alert>
          )}
        </DialogBody>
        <DialogFooter className="flex-row justify-between sm:justify-between">
          <div className="flex gap-2">
            <Button type="button" variant="ghost" disabled={pending} onClick={() => navigate('/logout')}>
              {t('workspaces.terms.prompt.signOut')}
            </Button>
            {otherWorkspaces.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="ghost" disabled={pending}>
                    {t('workspaces.terms.prompt.switchWorkspace')}
                    <ChevronDownIcon className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="max-h-72 overflow-y-auto">
                  {otherWorkspaces.map((other) => (
                    <DropdownMenuItem key={other.id} onSelect={() => navigate(`/w/${other.id}/dispatch`)}>
                      {other.name}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
          <Button type="button" disabled={!agreed || refreshing} isLoading={pending} onClick={handleAccept}>
            {t('workspaces.terms.prompt.accept')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
