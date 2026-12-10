/** How long the object URL lives after the click: a large file is still being read from it meanwhile. */
const REVOKE_AFTER_MS = 60_000;

/**
 * Saves the blob as a file in the browser's downloads. The object URL is revoked a minute later, not at once: some
 * browsers abort a large download whose URL is revoked while they still read it.
 */
export function downloadFile(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS);
}
