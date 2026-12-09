import { BracesIcon } from 'lucide-react';
import { useTranslation } from '@skeleton/core-translations';
import {
  InfoDisclosure,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@skeleton/web-components';
import { cn } from '@skeleton/core-utils';
import { emailParamText } from '../email-format';

/** The params the template was rendered with, folded: named as the templates read them. */
export function EmailParams({ params }: { params: Record<string, unknown> }) {
  const { t } = useTranslation();
  const entries = Object.entries(params);
  return (
    <InfoDisclosure icon={<BracesIcon />} title={t('adminEmails.params.title', { count: entries.length })}>
      {entries.length === 0 ? (
        <p>{t('adminEmails.params.none')}</p>
      ) : (
        <Table aria-label={t('adminEmails.params.tableLabel')}>
          <TableHeader>
            <TableRow>
              <TableHead>{t('adminEmails.params.param')}</TableHead>
              <TableHead>{t('adminEmails.params.value')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries.map(([name, value]) => (
              <TableRow key={name}>
                <TableCell className="font-mono body-sm text-foreground">{name}</TableCell>
                <TableCell
                  className={cn(
                    'whitespace-normal break-all font-mono body-sm',
                    value === null || value === '' ? 'text-muted-foreground' : 'text-foreground',
                  )}
                >
                  {value === '' ? '""' : emailParamText(value)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </InfoDisclosure>
  );
}
