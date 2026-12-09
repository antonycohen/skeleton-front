import { useUpdateOrganizationLlmLearningOptOut } from '@skeleton/core-api';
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

// The runs keep being recorded either way (support and cost need them): the opt-out only decides
// whether they may feed learning, and it applies to the runs already recorded too.

type OrganizationLlmLearningOptOutModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  /** The state being confirmed: `true` opts the workspace out, `false` opts it back in. */
  optedOut: boolean;
};

/**
 * Confirms a workspace's LLM learning opt-out. Back office only: the permission is held through
 * the super-admin alias, support switches it at the customer's request.
 */
export const OrganizationLlmLearningOptOutModal = ({
  open,
  onOpenChange,
  organizationId,
  optedOut,
}: OrganizationLlmLearningOptOutModalProps) => {
  const { t } = useTranslation();
  const updateOptOut = useUpdateOrganizationLlmLearningOptOut({
    onSuccess: () => {
      toast.success(
        optedOut
          ? t('adminOrganizations.llmLearning.optedOutToast')
          : t('adminOrganizations.llmLearning.optedInToast'),
      );
      onOpenChange(false);
    },
  });

  const handleConfirm = () => {
    updateOptOut.mutate({ organizationId, optedOut });
  };

  // A closed dialog forgets the last refusal: reopened, it starts clean.
  const handleOpenChange = (next: boolean) => {
    if (!next) updateOptOut.reset();
    onOpenChange(next);
  };

  // The API is the gate (403 for anyone but a super admin): the dialog stays open with its message.
  const error = updateOptOut.error;
  const refusal = error
    ? error.error || error.message || t('adminOrganizations.llmLearning.saveError')
    : null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>
            {optedOut
              ? t('adminOrganizations.llmLearning.optOutTitle')
              : t('adminOrganizations.llmLearning.optInTitle')}
          </DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-4">
          <DialogDescription className="text-foreground">
            {optedOut
              ? t('adminOrganizations.llmLearning.optOutDescription')
              : t('adminOrganizations.llmLearning.optInDescription')}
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
            onClick={() => handleOpenChange(false)}
          >
            {t('common.cancel')}
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            isLoading={updateOptOut.isPending}
          >
            {optedOut
              ? t('adminOrganizations.llmLearning.optOut')
              : t('adminOrganizations.llmLearning.optIn')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
