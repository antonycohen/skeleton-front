import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// vi.mock calls below are hoisted above every import by vitest
import { copyText } from './copy-text';

const { toast } = vi.hoisted(() => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('sonner', () => ({ toast }));

const setClipboard = (clipboard: unknown) =>
  Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true });

beforeEach(() => vi.clearAllMocks());
afterEach(() => setClipboard(undefined));

describe('copyText', () => {
  it('says it copied once the text is in the clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard({ writeText });

    expect(await copyText('some-id', 'Copied', 'Could not copy')).toBe(true);
    expect(writeText).toHaveBeenCalledWith('some-id');
    expect(toast.success).toHaveBeenCalledWith('Copied');
  });

  it('says it could not when the clipboard refuses, or is missing', async () => {
    for (const clipboard of [{ writeText: vi.fn().mockRejectedValue(new Error('denied')) }, undefined]) {
      setClipboard(clipboard);
      expect(await copyText('some-id', 'Copied', 'Could not copy')).toBe(false);
    }
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledTimes(2);
    expect(toast.error).toHaveBeenCalledWith('Could not copy');
  });
});
