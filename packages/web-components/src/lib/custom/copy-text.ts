import { toast } from 'sonner';
import { useTranslation } from '@skeleton/core-translations';

/**
 * Copies a text and says so; or says it could not (the clipboard refused, or missing outside HTTPS).
 * Whether it was copied. Both messages are already translated: components use {@link useCopyText}.
 */
export async function copyText(text: string, copiedMessage: string, failedMessage: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    toast.error(failedMessage);
    return false;
  }
  toast.success(copiedMessage);
  return true;
}

/** {@link copyText} with the translated failure message, and "Copied to clipboard" unless told otherwise. */
export function useCopyText(): (text: string, copiedMessage?: string) => Promise<boolean> {
  const { t } = useTranslation();
  return (text: string, copiedMessage?: string) =>
    copyText(text, copiedMessage ?? t('components.copyButton.copied'), t('components.copyText.failed'));
}
