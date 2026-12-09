import { useMutation, UseMutationOptions } from '@tanstack/react-query';
import { ApiError, skeletonApi } from '../../api';
import { ExportLlmRunsOptions, GetLlmRunsFilter } from '../../endpoints/llm-observability';

export type { ExportLlmRunsOptions } from '../../endpoints/llm-observability';

export type ExportLlmRunsParams = ExportLlmRunsOptions & {
  filters: GetLlmRunsFilter;
};

export const exportLlmRuns = async (params: ExportLlmRunsParams): Promise<Blob> => {
  const { filters, ...options } = params;
  return await skeletonApi.llmObservability.exportLlmRuns(filters, options);
};

/** Downloads the runs matching the filters as JSON Lines (the caller saves the blob). */
export const useExportLlmRuns = (
  options?: Omit<UseMutationOptions<Blob, ApiError, ExportLlmRunsParams>, 'mutationFn'>,
) => {
  return useMutation({
    mutationFn: exportLlmRuns,
    ...options,
  });
};
