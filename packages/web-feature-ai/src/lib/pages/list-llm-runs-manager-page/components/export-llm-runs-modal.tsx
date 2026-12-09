import { useState } from 'react';
import { toast } from 'sonner';
import { CloudDownload } from 'lucide-react';
import { GetLlmRunsFilter, useExportLlmRuns } from '@skeleton/core-api';
import { useTranslation } from '@skeleton/core-translations';
import {
  Button,
  Checkbox,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Label,
} from '@skeleton/web-components';
import { downloadBlob, todayStamp } from '../../shared';

type ExportLlmRunsModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The list's current filters: the export holds the same runs. */
  filters: GetLlmRunsFilter;
};

/** Downloads the runs of the current filters as JSON Lines, with or without their payloads. */
export function ExportLlmRunsModal({ open, onOpenChange, filters }: ExportLlmRunsModalProps) {
  const { t } = useTranslation();
  const [includePayloads, setIncludePayloads] = useState(false);
  const { mutateAsync: exportRuns, isPending } = useExportLlmRuns();

  const handleExport = () => {
    const download = exportRuns({ filters, includePayloads }).then((blob) =>
      downloadBlob(blob, `skeleton-llm-runs-${todayStamp()}.jsonl`),
    );
    toast.promise(download, {
      loading: t('adminLlm.runs.export.loading'),
      success: t('adminLlm.runs.export.success'),
      error: t('adminLlm.export.error'),
    });
    download.then(() => onOpenChange(false)).catch(() => undefined);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{t('adminLlm.runs.export.title')}</DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-4">
          <DialogDescription className="text-foreground">
            {t('adminLlm.runs.export.description')}
          </DialogDescription>
          <div className="flex items-start gap-3">
            <Checkbox
              id="export-llm-runs-include-payloads"
              checked={includePayloads}
              onCheckedChange={(checked) => setIncludePayloads(checked === true)}
            />
            <div className="flex flex-col gap-1">
              <Label htmlFor="export-llm-runs-include-payloads" className="label">
                {t('adminLlm.runs.export.includePayloads')}
              </Label>
              <span className="body text-muted-foreground">
                {t('adminLlm.runs.export.includePayloadsHint')}
              </span>
            </div>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={isPending} onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button type="button" onClick={handleExport} isLoading={isPending}>
            {!isPending && <CloudDownload className="size-4" />}
            {t('adminLlm.runs.export.submit')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
