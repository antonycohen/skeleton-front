import { useMemo } from 'react';
import { LlmAgentRunStatus, LlmRunStatus, ReadLlmRunUser, userDisplayName } from '@skeleton/core-api-models';
import { useTranslation } from '@skeleton/core-translations';
import { formatDurationMs, LlmDecimalFormat } from './llm-format';

type Intl = ReturnType<typeof useTranslation>['intl'];

const parseDate = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const TIME = { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' } as const;

function createLlmFormat(intl: Intl) {
  const t = (id: string, values?: Record<string, string | number>) => intl.formatMessage({ id }, values);
  const decimal: LlmDecimalFormat = (value, min, max) =>
    intl.formatNumber(value, { minimumFractionDigits: min, maximumFractionDigits: max });

  const runStatusLabels: Record<LlmRunStatus, string> = {
    succeeded: t('adminLlm.status.succeeded'),
    failed: t('adminLlm.status.failed'),
    cancelled: t('adminLlm.status.cancelled'),
  };
  const agentRunStatusLabels: Record<LlmAgentRunStatus, string> = {
    running: t('adminLlm.status.running'),
    succeeded: t('adminLlm.status.succeeded'),
    failed: t('adminLlm.status.failed'),
  };

  return {
    decimal,
    runStatusLabels,
    agentRunStatusLabels,

    /** What an intent produces: `text` and `image` are named, any other modality shows as sent. */
    modalityLabel: (modality: string | null | undefined): string | null => {
      switch (modality) {
        case 'text':
          return t('adminLlm.modality.text');
        case 'image':
          return t('adminLlm.modality.image');
        default:
          return modality ?? null;
      }
    },

    /** A profile of an intent's chain by its position: the baseline, then the fallbacks from 1. */
    profileLabel: (priority: number): string =>
      priority === 0 ? t('adminLlm.intent.baseline') : t('adminLlm.intent.fallback', { priority }),

    /** What a prompt of an intent version is: a template of the intent, code, or a profile's replacement. */
    intentPromptKindLabels: {
      system: t('adminLlm.intent.promptKind.system'),
      user: t('adminLlm.intent.promptKind.user'),
      code: t('adminLlm.intent.promptKind.code'),
      replacement: t('adminLlm.intent.promptKind.replacement'),
    } as Record<'system' | 'user' | 'code' | 'replacement', string>,

    /** A date and time to the second, in the reader's locale; an unparseable value is shown as received. */
    formatLlmDate: (value: string | null | undefined): string | null => {
      if (!value) return null;
      const date = parseDate(value);
      return date ? intl.formatDate(date, { day: '2-digit', month: 'short', year: 'numeric', ...TIME }) : value;
    },

    /** The same for a list: the year only when it is not this one. */
    formatLlmDateShort: (value: string | null | undefined): string | null => {
      if (!value) return null;
      const date = parseDate(value);
      if (!date) return value;
      const thisYear = date.getFullYear() === new Date().getFullYear();
      return intl.formatDate(date, { day: '2-digit', month: 'short', ...(thisYear ? {} : { year: 'numeric' }), ...TIME });
    },

    /** `850 ms`, `12.3 s`, `2 min 05 s`. */
    formatDurationMs: (ms: number | null | undefined) => formatDurationMs(ms, decimal),

    /** Dollars, with four decimals under a dollar: most single calls cost a fraction of a cent. */
    formatCostUsd: (cost: number | null | undefined): string | null => {
      if (cost == null) return null;
      // Below what rounds to $1.0000, which reads as $1.00 instead.
      const digits = cost < 0.99995 ? 4 : 2;
      return intl.formatNumber(cost, {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      });
    },

    formatTokens: (tokens: number | null | undefined): string => (tokens == null ? '-' : intl.formatNumber(tokens)),

    formatNumber: (value: number): string => intl.formatNumber(value),

    /** A size for a reader: `512 B`, `3.4 KB`, `120 KB`, `2.1 MB`; null when unknown. */
    formatLlmBytes: (bytes: number | null | undefined): string | null => {
      if (bytes == null) return null;
      if (bytes < 1024) return t('adminLlm.format.bytes', { value: intl.formatNumber(bytes) });
      // Below what rounds to 1024 KB, which reads as 1.0 MB instead.
      if (bytes < 1024 * 1024 - 512) {
        const digits = bytes < 10_240 ? 1 : 0;
        return t('adminLlm.format.kilobytes', { value: decimal(bytes / 1024, digits, digits) });
      }
      return t('adminLlm.format.megabytes', { value: decimal(bytes / (1024 * 1024), 1, 1) });
    },

    /** The user's name when known, else their email; "Deleted user" for an account erased since (no name, no email). */
    formatLlmUser: (user: ReadLlmRunUser | null | undefined): string | null =>
      user ? userDisplayName(user, t('common.deletedUser')) : null,
  };
}

export type LlmFormat = ReturnType<typeof createLlmFormat>;

/** The LLM pages' formatters (dates, durations, costs, sizes, status labels), bound to the reader's locale. */
export function useLlmFormat(): LlmFormat {
  const { intl } = useTranslation();
  return useMemo(() => createLlmFormat(intl), [intl]);
}
