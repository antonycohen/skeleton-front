import { format, isValid, parseISO } from 'date-fns';
import { XIcon } from 'lucide-react';
import { useTranslation } from '@skeleton/core-translations';
import { Button, DatePicker } from '@skeleton/web-components';

/** Days as `yyyy-MM-dd`, the way the address bar keeps them. */
export type DayRange = { from?: string; to?: string };

type DateRangeFilterProps = {
  value: DayRange;
  onChange: (value: DayRange) => void;
};

const toDay = (date: Date | undefined) => (date ? format(date, 'yyyy-MM-dd') : undefined);
/** A day from the address bar; a hand-edited value that is not a day is ignored, never thrown on. */
const fromDay = (day: string | undefined) => {
  const date = day ? parseISO(day) : undefined;
  return date && isValid(date) ? date : undefined;
};

const pickerClassName =
  'h-8 w-36 justify-start text-left body-sm data-[empty=true]:text-muted-foreground';

/** A range from the address bar, in order: reversed by hand, it is read the right way round. */
const ordered = (range: DayRange): DayRange =>
  range.from && range.to && range.from > range.to ? { from: range.to, to: range.from } : range;

/**
 * A day just picked stays where it was picked: a `from` after `to` (or a `to` before `from`) clears
 * the other end instead of matching nothing, or of moving the picked day to the other field.
 */
const picked = (range: DayRange, end: keyof DayRange): DayRange => {
  if (!range.from || !range.to || range.from <= range.to) return range;
  return end === 'from' ? { from: range.from } : { to: range.to };
};

/** Two days, both included: `to` is turned into the start of the next day by `dayRangeToInstants`. */
export function DateRangeFilter({ value, onChange }: DateRangeFilterProps) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-1">
      <DatePicker
        value={fromDay(value.from)}
        onChange={(date) => onChange(picked({ ...value, from: toDay(date) }, 'from'))}
        placeholder={t('adminLlm.filters.from')}
        className={pickerClassName}
      />
      <span className="body-sm text-muted-foreground">–</span>
      <DatePicker
        value={fromDay(value.to)}
        onChange={(date) => onChange(picked({ ...value, to: toDay(date) }, 'to'))}
        placeholder={t('adminLlm.filters.to')}
        className={pickerClassName}
      />
      {(value.from || value.to) && (
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label={t('adminLlm.filters.clearDates')}
          onClick={() => onChange({})}
        >
          <XIcon className="size-4" />
        </Button>
      )}
    </div>
  );
}

/**
 * The API's `from` (inclusive) and `to` (exclusive) instants for a range of local days: the end
 * day is included, so `to` is midnight at the start of the following day.
 */
export function dayRangeToInstants(range: DayRange): { from?: string; to?: string } {
  // A reversed range from the address bar is read in order too.
  const { from: first, to: last } = ordered(range);
  const from = fromDay(first);
  const to = fromDay(last);
  if (to) to.setDate(to.getDate() + 1);
  return { from: from?.toISOString(), to: to?.toISOString() };
}
