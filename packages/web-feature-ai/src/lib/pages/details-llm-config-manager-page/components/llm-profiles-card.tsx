import { useMemo } from 'react';
import { ReadLlmProfile } from '@skeleton/core-api-models';
import { useTranslation } from '@skeleton/core-translations';
import {
  Badge,
  Card,
  CardDescription,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@skeleton/web-components';
import { LlmSettingColumnId, LlmSettingFormat, otherSettings, settingColumnsFor } from './llm-settings';

type LlmProfilesCardProps = {
  title: string;
  description: string;
  profiles: ReadLlmProfile[];
  defaultProfile: string | null | undefined;
};

/**
 * One row per profile, one column per setting worth comparing (temperature, max tokens, timeout,
 * hedging, prices, cache), so that profiles read down the table; what only some profiles set is
 * listed, one per line, in the last column.
 */
export function LlmProfilesCard({ title, description, profiles, defaultProfile }: LlmProfilesCardProps) {
  const { t, intl } = useTranslation();
  const columns = settingColumnsFor(profiles);
  const headers: Record<LlmSettingColumnId, string> = {
    temperature: t('adminLlm.config.settings.temperature'),
    maxTokens: t('adminLlm.config.settings.maxTokens'),
    reasoningEffort: t('adminLlm.run.summary.effort'),
    requestTimeout: t('adminLlm.config.settings.requestTimeout'),
    hedgeDelay: t('adminLlm.config.settings.hedgeDelay'),
    price: t('adminLlm.config.settings.price'),
    cacheStrategy: t('adminLlm.config.settings.cacheStrategy'),
  };
  const yes = t('adminLlm.config.settings.yes');
  const no = t('adminLlm.config.settings.no');
  const format = useMemo<LlmSettingFormat>(
    () => ({
      yesNo: (value) => (value ? yes : no),
      number: (value) => intl.formatNumber(value, { maximumFractionDigits: 20 }),
      price: (value) =>
        intl.formatNumber(value, { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    }),
    [intl, yes, no],
  );
  return (
    <Card className="gap-4 px-6">
      <div className="flex flex-col gap-1">
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </div>
      {profiles.length === 0 ? (
        <p className="body text-muted-foreground">{t('adminLlm.config.profiles.empty')}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('adminLlm.run.summary.profile')}</TableHead>
              {columns.map((column) => (
                <TableHead key={column.id} className="whitespace-normal">
                  {headers[column.id]}
                </TableHead>
              ))}
              <TableHead>{t('adminLlm.config.profiles.other')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {profiles.map((profile) => {
              const settings = profile.settings ?? {};
              const others = otherSettings(settings, columns, format);
              return (
                <TableRow key={profile.name}>
                  <TableCell className="min-w-64 max-w-80 whitespace-normal align-top">
                    <div className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono body-sm font-medium text-foreground">{profile.name}</span>
                        {profile.name === defaultProfile && <Badge variant="secondary">{t('adminLlm.config.profiles.default')}</Badge>}
                      </div>
                      <span className="break-words body-sm text-muted-foreground">
                        {profile.provider?.toLowerCase() ?? '-'} · <span className="font-mono">{profile.model ?? '-'}</span>
                      </span>
                    </div>
                  </TableCell>
                  {columns.map((column) => {
                    const value = column.render(settings, format);
                    return (
                      <TableCell key={column.id} className="align-top body-sm tabular-nums">
                        {value ?? <span className="text-muted-foreground">-</span>}
                      </TableCell>
                    );
                  })}
                  <TableCell className="min-w-56 whitespace-normal align-top">
                    {others.length === 0 ? (
                      <span className="text-muted-foreground">-</span>
                    ) : (
                      <dl className="flex flex-col gap-0.5 body-sm">
                        {others.map(([label, value]) => (
                          <div key={label} className="flex flex-wrap gap-x-1.5">
                            <dt className="text-muted-foreground">{label}</dt>
                            <dd className="break-all font-mono text-foreground">{value}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </Card>
  );
}
