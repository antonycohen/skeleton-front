import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';
import {CopyButton} from './copy-button';

const toast = vi.hoisted(() => ({success: vi.fn()}));

vi.mock('sonner', () => ({toast}));

describe('CopyButton', () => {
  const writeText = vi.fn(() => Promise.resolve());

  beforeEach(() => {
    Object.defineProperty(navigator, 'clipboard', {value: {writeText}, configurable: true});
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('copies the value, says so, then calls onCopy', () => {
    const onCopy = vi.fn();
    render(<CopyButton value="secret-value" onCopy={onCopy}/>);

    fireEvent.click(screen.getByRole('button'));

    expect(writeText).toHaveBeenCalledWith('secret-value');
    expect(toast.success).toHaveBeenCalledWith('Copied to clipboard');
    expect(onCopy).toHaveBeenCalledTimes(1);
  });

  it('copies without an onCopy', () => {
    render(<CopyButton value="secret-value" toastMessage="Key copied"/>);

    fireEvent.click(screen.getByRole('button'));

    expect(writeText).toHaveBeenCalledWith('secret-value');
    expect(toast.success).toHaveBeenCalledWith('Key copied');
  });
});
