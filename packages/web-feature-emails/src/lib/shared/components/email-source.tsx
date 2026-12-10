import { useTranslation } from '@skeleton/core-translations';
import { BadgeStatus } from '@skeleton/web-components';
import type { AdminEmailPreview } from '@skeleton/core-api-models';

/** What a preview says of its template's origin. */
export type EmailSourceProps = Pick<AdminEmailPreview, 'source' | 'sourceNote' | 'templateId'>;

/**
 * Where the template comes from: Brevo's (what is really sent), or the repository's source file, with
 * the reason Brevo's is not shown (not created there yet, Brevo could not be read). A note on a
 * Brevo template (a warning) shows under its badge too. The note is the backend's, shown as sent.
 */
export function EmailSource({ preview }: { preview: EmailSourceProps }) {
  const { t } = useTranslation();
  const badge =
    preview.source === 'brevo' ? (
      <BadgeStatus variant="green" className="whitespace-nowrap">
        {preview.templateId
          ? t('adminEmails.source.brevoTemplate', { id: preview.templateId })
          : t('adminEmails.source.brevo')}
      </BadgeStatus>
    ) : (
      <BadgeStatus variant="yellow" className="whitespace-nowrap">
        {t('adminEmails.source.repository')}
      </BadgeStatus>
    );
  if (!preview.sourceNote) return badge;
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <span title={preview.sourceNote}>{badge}</span>
      <span className="body-sm font-normal text-muted-foreground">{preview.sourceNote}</span>
    </span>
  );
}
