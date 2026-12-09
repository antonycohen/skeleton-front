import { useMemo, useState } from 'react';
import { useTranslation } from '@skeleton/core-translations';
import { cn } from '@skeleton/core-utils';
import { DiffLine, foldUnchanged } from '../text-diff';

const lineTone = {
  equal: '',
  added: 'bg-emerald-50 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-100',
  removed: 'bg-rose-50 text-rose-950 dark:bg-rose-950/40 dark:text-rose-100',
} as const;

const segmentTone = {
  equal: '',
  added: 'rounded-sm bg-emerald-200 dark:bg-emerald-800',
  removed: 'rounded-sm bg-rose-200 dark:bg-rose-800',
} as const;

const sign = { equal: ' ', added: '+', removed: '−' } as const;

function DiffRow({ line }: { line: DiffLine }) {
  return (
    <tr className={lineTone[line.op]} data-op={line.op}>
      <td className="w-10 select-none px-2 text-right align-top text-muted-foreground">{line.beforeLine ?? ''}</td>
      <td className="w-10 select-none px-2 text-right align-top text-muted-foreground">{line.afterLine ?? ''}</td>
      <td className="w-4 select-none align-top">{sign[line.op]}</td>
      <td className="whitespace-pre-wrap break-words pr-3">
        {line.segments
          ? line.segments.map((segment, index) => (
              <span key={index} className={segmentTone[segment.op]}>
                {segment.text}
              </span>
            ))
          : line.text || ' '}
      </td>
    </tr>
  );
}

/** A line diff, unchanged runs folded behind a button that unfolds them. */
export function TextDiffView({ lines, className }: { lines: DiffLine[]; className?: string }) {
  const { t } = useTranslation();
  const chunks = useMemo(() => foldUnchanged(lines), [lines]);
  const [unfolded, setUnfolded] = useState<ReadonlySet<number>>(new Set());

  return (
    <div className={cn('max-h-[640px] overflow-auto bg-muted/40 py-1 font-mono body-sm text-foreground', className)}>
      <table className="w-full border-collapse">
        <tbody>
          {chunks.map((chunk, index) =>
            chunk.kind === 'folded' && !unfolded.has(index) ? (
              <tr key={index}>
                <td colSpan={4} className="px-2 py-0.5">
                  <button
                    type="button"
                    className="w-full rounded-sm bg-muted py-0.5 text-center text-muted-foreground hover:text-foreground"
                    onClick={() => setUnfolded((current) => new Set(current).add(index))}
                  >
                    ⋯ {t('adminLlm.diff.unchangedLines', { count: chunk.lines.length })}
                  </button>
                </td>
              </tr>
            ) : (
              chunk.lines.map((line, lineIndex) => <DiffRow key={`${index}-${lineIndex}`} line={line} />)
            ),
          )}
        </tbody>
      </table>
    </div>
  );
}
