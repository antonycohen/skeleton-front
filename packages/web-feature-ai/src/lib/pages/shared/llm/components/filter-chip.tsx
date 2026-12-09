import { XIcon } from 'lucide-react';
import { useTranslation } from '@skeleton/core-translations';
import { Badge } from '@skeleton/web-components';

/** A criterion that came with the link (an agent run, a job…): shown, and removable. */
export function FilterChip({ label, value, onRemove }: { label: string; value: string; onRemove: () => void }) {
  const { t } = useTranslation();
  return (
    <Badge variant="secondary" className="h-8 gap-1.5 rounded-md px-2 body-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="max-w-40 truncate font-mono">{value}</span>
      <button type="button" onClick={onRemove} aria-label={t('adminLlm.filters.remove', { label })}>
        <XIcon className="size-3.5" />
      </button>
    </Badge>
  );
}
