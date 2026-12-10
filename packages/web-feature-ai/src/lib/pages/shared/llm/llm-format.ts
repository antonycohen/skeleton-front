import { format } from 'date-fns';
import { LlmAgentRunStatus, LlmRunStatus } from '@skeleton/core-api-models';
import { BadgeStatusVariant } from '@skeleton/web-components';

/**
 * Formats a decimal number with between `min` and `max` fraction digits. The pure formatters below
 * take one so that they print in the reader's locale; without one, they print in English.
 */
export type LlmDecimalFormat = (value: number, min: number, max: number) => string;

const englishDecimal: LlmDecimalFormat = (value, min, max) =>
  value.toLocaleString('en', { minimumFractionDigits: min, maximumFractionDigits: max });

export const llmRunStatusVariants: Record<LlmRunStatus, BadgeStatusVariant> = {
  succeeded: 'green',
  failed: 'red',
  cancelled: 'neutral',
};

export const llmAgentRunStatusVariants: Record<LlmAgentRunStatus, BadgeStatusVariant> = {
  running: 'yellow',
  succeeded: 'green',
  failed: 'red',
};

/** A step's status is free text on the API side: the known ones get their color, others stay neutral. */
export function llmStepStatusVariant(status: string | null | undefined): BadgeStatusVariant {
  switch (status?.toLowerCase()) {
    case 'succeeded':
    case 'completed':
    case 'done':
      return 'green';
    case 'failed':
      return 'red';
    case 'running':
      return 'yellow';
    default:
      return 'neutral';
  }
}

/** `850 ms`, `12.3 s`, `2 min 05 s`. */
export function formatDurationMs(ms: number | null | undefined, decimal: LlmDecimalFormat = englishDecimal): string | null {
  if (ms == null) return null;
  if (ms < 999.5) return `${decimal(Math.round(ms), 0, 0)} ms`;
  if (ms < 59_950) return `${decimal(ms / 1000, 1, 1)} s`;
  // Rounded to the second before splitting: 119.6 s is 2 min 00 s, never 1 min 60 s.
  const total = Math.round(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${decimal(minutes, 0, 0)} min ${String(seconds).padStart(2, '0')} s`;
}

/**
 * A value as readable JSON: a string that parses (a structured output, tool arguments) is
 * pretty-printed, any other string is shown as is.
 */
export function toReadableJson(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        return JSON.stringify(JSON.parse(trimmed), null, 2);
      } catch {
        return value;
      }
    }
    return value;
  }
  return JSON.stringify(value, null, 2);
}

/** Whether there is anything to show: not null, not an empty string, object or array. */
export function hasContent(value: unknown): boolean {
  if (value == null) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'object') return Object.keys(value as object).length > 0;
  return true;
}

/** Saves a blob the API answered with, under the given name. */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Later, not at once: some browsers start the download after click() returns.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** `2026-10-20`, for the names of the exported files (the API's own name is not readable cross-origin). */
export function todayStamp(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

/** An agent run's page: its id is the agent framework's own, not a UUID, so it is escaped. */
export const llmAgentRunPath = (id: string | null | undefined) => `/llm/agent-runs/${encodeURIComponent(id ?? '')}`;
