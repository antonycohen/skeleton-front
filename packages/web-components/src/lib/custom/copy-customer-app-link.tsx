import { Link2Icon } from 'lucide-react';
import { customerAppUrl } from '@skeleton/core-utils';
import { useTranslation } from '@skeleton/core-translations';
import { Button } from '../ui/button';
import { useCopyText } from './copy-text';
import { Tooltip, TooltipContent, TooltipTrigger } from '../ui/tooltip';

/**
 * Back office: copies the customer app's address of a workspace's screen, for staff to send to the
 * customer ("here is the page I mean"). A copy, not an "Open": staff who are not members of the
 * workspace cannot open it, and the tooltip says so. Nothing where the customer app's address is unknown.
 */
export function CopyCustomerAppLink({
  workspaceId,
  path,
  label,
}: {
  workspaceId: string | null | undefined;
  /** Inside the workspace: `/dashboard`, `/settings/teams`… */
  path: string;
  /** Defaults to the translated "Copy customer app link". */
  label?: string;
}) {
  const { t } = useTranslation();
  const copy = useCopyText();
  const url = workspaceId ? customerAppUrl(workspaceId, path) : null;
  if (!url) return null;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={(event) => {
            event.stopPropagation();
            void copy(url, t('components.customerAppLink.copied'));
          }}
        >
          <Link2Icon className="size-4" />
          {label ?? t('components.customerAppLink.copy')}
        </Button>
      </TooltipTrigger>
      <TooltipContent className="max-w-72">{t('components.customerAppLink.tooltip')}</TooltipContent>
    </Tooltip>
  );
}
