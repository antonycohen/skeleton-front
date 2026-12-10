import { useParams } from 'react-router-dom';
import { InfoIcon, MailXIcon } from 'lucide-react';
import { useGetAdminEmailPreview } from '@skeleton/core-api';
import { useTranslation } from '@skeleton/core-translations';
import { Card, CardDescription, CardTitle, DetailList, DetailRow, Skeleton } from '@skeleton/web-components';
import { LayoutContent, LayoutHeader, LayoutTopbar, useBreadcrumb } from '@skeleton/web-layout';
import { EmailCategoryBadge, EmailFrame, EmailParams, emailPreviewPath, emailsPath, EmailSource } from '../../shared';

/**
 * An e-mail the backend sends, as its recipient sees it: subject, preview text and body, rendered by
 * the backend from Brevo's template (or the repository's source) with sample values. Nothing is sent.
 */
export function EmailPreviewManagerPage() {
  const { t } = useTranslation();
  const { templateName = '' } = useParams<{ templateName: string }>();
  const { data: preview, isLoading, error } = useGetAdminEmailPreview(templateName, { enabled: !!templateName });

  const title = preview?.title ?? templateName;

  const breadcrumbs = useBreadcrumb(
    [
      { label: t('adminEmails.breadcrumb.home'), to: '/' },
      { label: t('adminEmails.list.title'), to: emailsPath() },
      { label: title, to: emailPreviewPath(templateName) },
    ],
    true,
  );

  return (
    <div>
      <header className="sticky top-0 z-30">
        <LayoutTopbar breadcrumbs={breadcrumbs} />
      </header>
      <LayoutContent width="full">
        {/* The title once read; until then (or without a preview), the template's name alone. */}
        <LayoutHeader
          pageTitle={title}
          titleAddon={preview && <EmailCategoryBadge category={preview.category} />}
          pageDescription={preview ? preview.templateName : undefined}
        />

        {isLoading && !preview ? (
          <div className="flex flex-col gap-6">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-[640px] w-full" />
          </div>
        ) : error && !preview ? (
          <Card className="gap-2 border-rose-200 px-6" role="alert">
            <CardTitle className="text-rose-700">
              {error.httpCode === 404 ? t('adminEmails.preview.notFound') : t('adminEmails.preview.loadError')}
            </CardTitle>
            <CardDescription>{error.error}</CardDescription>
          </Card>
        ) : (
          preview && (
            <div className="flex flex-col gap-6">
              <Card className="gap-4 px-6">
                <DetailList>
                  <DetailRow label={t('adminEmails.column.recipient')}>{preview.recipient}</DetailRow>
                  <DetailRow label={t('adminEmails.column.trigger')}>{preview.trigger}</DetailRow>
                  <DetailRow label={t('adminEmails.column.subject')}>
                    {preview.subject ?? (
                      <span className="body-sm font-normal text-muted-foreground">
                        {t('adminEmails.preview.subjectUnknown')}
                      </span>
                    )}
                  </DetailRow>
                  <DetailRow label={t('adminEmails.preview.previewText')}>{preview.previewText}</DetailRow>
                  <DetailRow label={t('adminEmails.preview.template')} mono>
                    {preview.templateName}
                  </DetailRow>
                  <DetailRow label={t('adminEmails.preview.source')}>
                    <EmailSource preview={preview} />
                  </DetailRow>
                </DetailList>
              </Card>

              <p className="flex items-start gap-2 body-sm text-muted-foreground" data-testid="email-sample-note">
                <InfoIcon className="mt-0.5 size-4 shrink-0" />
                <span>{t('adminEmails.preview.sampleNote')}</span>
              </p>

              {preview.html !== null ? (
                <EmailFrame
                  html={preview.html}
                  title={t('adminEmails.preview.frameTitle', { templateName: preview.templateName })}
                />
              ) : (
                // Neither in Brevo nor in the repository: the source's note says so, above.
                <div
                  className="flex flex-col items-center justify-center rounded-2xl bg-muted py-16 text-center"
                  data-testid="email-no-html"
                >
                  <MailXIcon className="mb-2 size-6 text-muted-foreground" />
                  <p className="title-md text-foreground">{t('adminEmails.preview.nothingToShow')}</p>
                  <p className="body text-muted-foreground">{t('adminEmails.preview.nothingToShowDescription')}</p>
                </div>
              )}

              <EmailParams params={preview.params} />
            </div>
          )
        )}
      </LayoutContent>
    </div>
  );
}
