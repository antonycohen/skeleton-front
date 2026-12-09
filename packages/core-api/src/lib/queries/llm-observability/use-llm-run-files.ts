import { useMutation, UseMutationOptions, useQuery, UseQueryOptions } from '@tanstack/react-query';
import { ApiError, skeletonApi } from '../../api';

/** One of the files kept with a run (an image its call sent), as a blob: the API needs the operator's token. */
export const useGetLlmRunFile = (
  runId: string,
  file: string,
  options?: Omit<UseQueryOptions<Blob, ApiError>, 'queryKey' | 'queryFn'>,
) =>
  useQuery({
    // A kept file never changes, but images are heavy: dropped from memory a minute after their page.
    staleTime: Infinity,
    gcTime: 60_000,
    ...options,
    queryKey: ['llm-run-file', runId, file],
    queryFn: () => skeletonApi.llmObservability.getLlmRunFile(runId, file),
  });

/** Downloads the state an agent step received, whole, as a JSON file (the caller saves the blob). */
export const useDownloadLlmAgentRunStepInput = (
  options?: Omit<UseMutationOptions<Blob, ApiError, { runId: string; stepId: string }>, 'mutationFn'>,
) =>
  useMutation({
    mutationFn: ({ runId, stepId }) => skeletonApi.llmObservability.downloadLlmAgentRunStepInput(runId, stepId),
    ...options,
  });

/** Downloads a run's whole payload as a JSON file (the caller saves the blob). */
export const useDownloadLlmRunPayload = (
  options?: Omit<UseMutationOptions<Blob, ApiError, string>, 'mutationFn'>,
) =>
  useMutation({
    mutationFn: (runId: string) => skeletonApi.llmObservability.downloadLlmRunPayload(runId),
    ...options,
  });
