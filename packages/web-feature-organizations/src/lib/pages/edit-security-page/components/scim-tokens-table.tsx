import {
  Badge,
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@skeleton/web-components';
import { ReadScimToken, userDisplayName } from '@skeleton/core-api-models';
import { useTranslation } from '@skeleton/core-translations';
import { formatDate } from '../format-date';
import { formatTimeAgo } from '../../../utils/format-time-ago';

export type ScimTokensTableProps = {
  tokens: ReadScimToken[];
  /** Admins revoke; without it the table is read-only. */
  onRevoke?: (token: ReadScimToken) => void;
};

/** The workspace's unrevoked SCIM tokens — two at most, so a plain table rather than a collection. */
export function ScimTokensTable({ tokens, onRevoke }: ScimTokensTableProps) {
  const { t, intl } = useTranslation();
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t('security.scim.tokens.created')}</TableHead>
          <TableHead>{t('security.scim.tokens.createdBy')}</TableHead>
          <TableHead>{t('security.scim.tokens.lastUsed')}</TableHead>
          {onRevoke && (
            <TableHead className="text-right">
              <span className="sr-only">{t('common.actions')}</span>
            </TableHead>
          )}
        </TableRow>
      </TableHeader>
      <TableBody>
        {tokens.map((token) => (
          <TableRow key={token.id}>
            <TableCell>
              <div className="flex items-center gap-2">
                <span>{formatDate(token.createdAt)}</span>
                {token.unused && (
                  <Badge variant="warning">{t('security.scim.tokens.unused')}</Badge>
                )}
              </div>
            </TableCell>
            {/* The creator's name, else address; "Deleted user" for an account erased since. */}
            <TableCell>
              {token.createdBy ? userDisplayName(token.createdBy, t('common.deletedUser')) : '—'}
            </TableCell>
            <TableCell>
              {token.lastUsedAt ? (
                <div className="flex flex-col">
                  <span>{formatTimeAgo(intl, token.lastUsedAt)}</span>
                  {token.lastUsedIp && (
                    <span className="code text-muted-foreground">
                      {t('security.scim.tokens.fromIp', { ip: token.lastUsedIp })}
                    </span>
                  )}
                </div>
              ) : (
                <span className="text-muted-foreground">{t('security.scim.tokens.never')}</span>
              )}
            </TableCell>
            {onRevoke && (
              <TableCell className="text-right">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-destructive"
                  onClick={() => onRevoke(token)}
                >
                  {t('security.scim.tokens.revoke')}
                </Button>
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
