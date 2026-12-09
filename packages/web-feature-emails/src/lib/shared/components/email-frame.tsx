import { useState } from 'react';
import { MonitorIcon, SmartphoneIcon } from 'lucide-react';
import { useTranslation } from '@skeleton/core-translations';
import { Button, ButtonGroup } from '@skeleton/web-components';

const WIDTHS = [
  { id: 'desktop', labelKey: 'adminEmails.frame.desktop', width: 600, Icon: MonitorIcon },
  { id: 'mobile', labelKey: 'adminEmails.frame.mobile', width: 375, Icon: SmartphoneIcon },
] as const;

type Width = (typeof WIDTHS)[number]['id'];

/**
 * The e-mail's HTML in a frame, at an inbox's width. Sandboxed with no permission at all (`sandbox=""`):
 * no script runs and the document gets an origin of its own, so a template (stored in Brevo, edited by
 * hand) can neither act as the operator nor read the back office.
 */
export function EmailFrame({ html, title }: { html: string; title: string }) {
  const { t } = useTranslation();
  const [width, setWidth] = useState<Width>('desktop');
  const { width: pixels } = WIDTHS.find((candidate) => candidate.id === width) ?? WIDTHS[0];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="body-sm text-muted-foreground">{t('adminEmails.frame.pixels', { pixels })}</span>
        <ButtonGroup aria-label={t('adminEmails.frame.width')}>
          {WIDTHS.map(({ id, labelKey, Icon }) => (
            <Button
              key={id}
              type="button"
              size="sm"
              variant={width === id ? 'secondary' : 'outline'}
              aria-pressed={width === id}
              onClick={() => setWidth(id)}
            >
              <Icon className="size-4" />
              {t(labelKey)}
            </Button>
          ))}
        </ButtonGroup>
      </div>
      <div className="flex justify-center overflow-x-auto rounded-2xl bg-muted p-4">
        <iframe
          title={title}
          srcDoc={html}
          sandbox=""
          referrerPolicy="no-referrer"
          style={{ width: pixels }}
          className="h-[880px] shrink-0 rounded-md border border-border-subtle bg-white"
        />
      </div>
    </div>
  );
}
