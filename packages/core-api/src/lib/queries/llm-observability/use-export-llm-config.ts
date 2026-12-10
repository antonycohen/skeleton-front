import { useMutation, UseMutationOptions } from '@tanstack/react-query';
import { ApiError, skeletonApi } from '../../api';

export const exportLlmConfig = async (): Promise<Blob> => {
  return await skeletonApi.llmObservability.exportLlmConfig();
};

/** Downloads the LLM configuration as a JSON file (the caller saves the blob). */
export const useExportLlmConfig = (
  options?: Omit<UseMutationOptions<Blob, ApiError, void>, 'mutationFn'>,
) => {
  return useMutation({
    mutationFn: exportLlmConfig,
    ...options,
  });
};
