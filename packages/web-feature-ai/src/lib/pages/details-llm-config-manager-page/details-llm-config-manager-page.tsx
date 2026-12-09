import { CloudDownload } from 'lucide-react';
import { toast } from 'sonner';
import { useExportLlmConfig, useGetLlmConfig } from '@skeleton/core-api';
import { useTranslation } from '@skeleton/core-translations';
import { Button, Card, CardDescription, CardTitle, Skeleton } from '@skeleton/web-components';
import { LayoutContent, LayoutHeader, LayoutTopbar, useBreadcrumb } from '@skeleton/web-layout';
import { DetailList, DetailRow, downloadBlob, todayStamp, useLlmFormat } from '../shared';
import { LlmProfilesCard } from './components/llm-profiles-card';
import { LlmIntentsCard } from './components/llm-intents-card';

export function LlmConfigDetailsManagerPage() {
  const { t } = useTranslation();
  const { formatLlmDate, formatNumber } = useLlmFormat();
  const { data: config, isLoading, error } = useGetLlmConfig();
  const { mutateAsync: exportConfig, isPending: isExporting } = useExportLlmConfig();

  const breadcrumbs = useBreadcrumb(
    [
      { label: t('adminLlm.breadcrumb.home'), to: '/' },
      { label: t('adminLlm.breadcrumb.config'), to: '/llm/config' },
    ],
    true,
  );

  const handleExport = () => {
    const download = exportConfig().then((blob) => downloadBlob(blob, `skeleton-llm-config-${todayStamp()}.json`));
    toast.promise(download, {
      loading: t('adminLlm.config.export.loading'),
      success: t('adminLlm.config.export.success'),
      error: t('adminLlm.export.error'),
    });
  };

  return (
    <div>
      <header className="sticky top-0 z-30">
        <LayoutTopbar breadcrumbs={breadcrumbs} />
      </header>
      <LayoutContent>
        <LayoutHeader
          pageTitle={t('adminLlm.config.title')}
          pageDescription={t('adminLlm.config.description')}
          actions={
            <Button variant="outline" onClick={handleExport} isLoading={isExporting}>
              {!isExporting && <CloudDownload className="size-4" />}
              {t('adminLlm.config.export.action')}
            </Button>
          }
        />

        {isLoading && !config ? (
          <div className="flex flex-col gap-6">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-64 w-full" />
            <Skeleton className="h-96 w-full" />
          </div>
        ) : error && !config ? (
          <Card className="gap-2 border-rose-200 px-6">
            <CardTitle className="text-rose-700">{t('adminLlm.config.loadError')}</CardTitle>
            <CardDescription>{error.error}</CardDescription>
          </Card>
        ) : (
          config && (
            <div className="flex flex-col gap-6">
              <Card className="gap-4 px-6">
                <CardTitle>{t('adminLlm.config.defaults.title')}</CardTitle>
                <DetailList>
                  <DetailRow label={t('adminLlm.config.defaults.profile')} mono>
                    {config.defaultProfile}
                  </DetailRow>
                  {config.imageProfiles != null && (
                    <DetailRow label={t('adminLlm.config.defaults.imageProfile')} mono>
                      {config.defaultImageProfile}
                    </DetailRow>
                  )}
                  <DetailRow label={t('adminLlm.config.defaults.snapshot')}>{formatLlmDate(config.generatedAt)}</DetailRow>
                  <DetailRow label={t('adminLlm.config.intents.title')}>{formatNumber(config.intents?.length ?? 0)}</DetailRow>
                </DetailList>
              </Card>

              <LlmProfilesCard
                title={t('adminLlm.config.profiles.title')}
                description={t('adminLlm.config.profiles.description')}
                profiles={config.profiles ?? []}
                defaultProfile={config.defaultProfile}
              />

              {/* Image profiles only exist where the API declares an image modality */}
              {config.imageProfiles != null && (
                <LlmProfilesCard
                  title={t('adminLlm.config.imageProfiles.title')}
                  description={t('adminLlm.config.imageProfiles.description')}
                  profiles={config.imageProfiles}
                  defaultProfile={config.defaultImageProfile}
                />
              )}

              <LlmIntentsCard intents={config.intents ?? []} />
            </div>
          )
        )}
      </LayoutContent>
    </div>
  );
}
