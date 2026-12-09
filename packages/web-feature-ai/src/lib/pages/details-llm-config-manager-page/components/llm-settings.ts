/**
 * How a profile's settings read in the profiles table. The API sends each profile as configured
 * (its keys are the configuration's, nothing is assumed about them), so the settings every profile
 * is compared on get a column of their own, in human units, and whatever else a profile sets is
 * listed in a last column.
 */

/** Settings shown elsewhere (their own columns, or meaningless here). */
const HIDDEN_KEYS = new Set(['provider', 'model', 'inputCostPerMtok', 'outputCostPerMtok']);

/**
 * How values print: the page passes the reader's locale (`yes` / `oui`, `1,000` / `1 000`, `$3.00` /
 * `3,00 $US`); without one, they print in English.
 */
export type LlmSettingFormat = {
  yesNo: (value: boolean) => string;
  /** A number as is, grouped: `16,000`, `0.3`. */
  number: (value: number) => string;
  /** A price in dollars, two decimals. */
  price: (value: number) => string;
};

export const englishSettingFormat: LlmSettingFormat = {
  yesNo: (value) => (value ? 'yes' : 'no'),
  number: (value) => value.toLocaleString('en', { maximumFractionDigits: 20 }),
  price: (value) => `$${value.toFixed(2)}`,
};

/** The columns the table may show, in the order they are read; the page names them. */
export type LlmSettingColumnId =
  | 'temperature'
  | 'maxTokens'
  | 'reasoningEffort'
  | 'requestTimeout'
  | 'hedgeDelay'
  | 'price'
  | 'cacheStrategy';

export type LlmSettingColumn = {
  id: LlmSettingColumnId;
  /** Whether a profile sets anything this column shows. */
  has: (settings: Record<string, unknown>) => boolean;
  render: (settings: Record<string, unknown>, format?: LlmSettingFormat) => string | null;
  /** The keys the column shows, kept out of the "Other" list. */
  keys: string[];
};

const single = (
  id: LlmSettingColumnId,
  key: string,
  print: (value: unknown, format: LlmSettingFormat) => string,
): LlmSettingColumn => ({
  id,
  keys: [key],
  has: (settings) => settings[key] != null,
  render: (settings, format = englishSettingFormat) => (settings[key] != null ? print(settings[key], format) : null),
});

const formatCount = (value: unknown, format: LlmSettingFormat) =>
  typeof value === 'number' ? format.number(value) : String(value);

const formatPrice = (value: unknown, format: LlmSettingFormat) =>
  typeof value === 'number' ? format.price(value) : '-';

/** The settings worth comparing across profiles, in the order they are read. */
export const LLM_SETTING_COLUMNS: LlmSettingColumn[] = [
  single('temperature', 'temperature', formatCount),
  single('maxTokens', 'maxTokens', formatCount),
  single('reasoningEffort', 'reasoningEffort', (value) => String(value).toLowerCase()),
  single('requestTimeout', 'requestTimeout', formatSettingValue),
  single('hedgeDelay', 'hedgeDelay', formatSettingValue),
  {
    id: 'price',
    keys: ['inputCostPerMtok', 'outputCostPerMtok'],
    has: (settings) => settings['inputCostPerMtok'] != null || settings['outputCostPerMtok'] != null,
    render: (settings, format = englishSettingFormat) =>
      settings['inputCostPerMtok'] == null && settings['outputCostPerMtok'] == null
        ? null
        : `${formatPrice(settings['inputCostPerMtok'], format)} / ${formatPrice(settings['outputCostPerMtok'], format)}`,
  },
  single('cacheStrategy', 'cacheStrategy', formatSettingValue),
];

/** The columns at least one of these profiles sets: an image profile table has none of the chat ones. */
export function settingColumnsFor(profiles: Array<{ settings?: Record<string, unknown> | null }>): LlmSettingColumn[] {
  return LLM_SETTING_COLUMNS.filter((column) => profiles.some((profile) => column.has(profile.settings ?? {})));
}

/** The settings no column shows, as `[label, value]`, sorted by label. */
export function otherSettings(
  settings: Record<string, unknown> | null | undefined,
  columns: LlmSettingColumn[],
  format: LlmSettingFormat = englishSettingFormat,
): Array<[string, string]> {
  const shown = new Set([...HIDDEN_KEYS, ...columns.flatMap((column) => column.keys)]);
  return Object.entries(settings ?? {})
    .filter(([key, value]) => !shown.has(key) && value !== null && value !== undefined)
    .map(([key, value]): [string, string] => [settingLabel(key), formatSettingValue(value, format)])
    .sort(([a], [b]) => a.localeCompare(b));
}

/** `allowDataCollection` → `allow data collection`: the configuration's own key, made readable. */
export function settingLabel(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .toLowerCase();
}

/**
 * A setting's value for a reader: ISO durations as `2 min 30 s`, booleans as yes / no, enum-like
 * constants in lower case (`SYSTEM_AND_TOOLS` → `system and tools`), anything structured as JSON.
 */
export function formatSettingValue(value: unknown, format: LlmSettingFormat = englishSettingFormat): string {
  if (typeof value === 'boolean') return format.yesNo(value);
  if (typeof value === 'number') return format.number(value);
  if (typeof value === 'string') {
    const duration = formatIsoDuration(value, format);
    if (duration) return duration;
    if (/^[A-Z][A-Z0-9_]+$/.test(value)) return value.replace(/_/g, ' ').toLowerCase();
    return value;
  }
  return JSON.stringify(value);
}

/** `PT2M30S` → `2 min 30 s`, `PT20M` → `20 min`, `PT1H` → `1 h`; null when it is not one. */
export function formatIsoDuration(value: string, format: LlmSettingFormat = englishSettingFormat): string | null {
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/.exec(value);
  if (!match || (!match[1] && !match[2] && !match[3])) return null;
  const parts = [
    match[1] ? `${format.number(Number(match[1]))} h` : null,
    match[2] ? `${format.number(Number(match[2]))} min` : null,
    match[3] ? `${format.number(Number(match[3]))} s` : null,
  ];
  return parts.filter(Boolean).join(' ');
}
