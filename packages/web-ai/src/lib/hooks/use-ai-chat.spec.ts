import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { StreamEvent } from '@skeleton/core-api-models';
import { createAiChatEventBus } from '../types/plugin';
import { STREAM_IDLE_MS, useAiChat } from './use-ai-chat';

const event = (value: unknown) => value as StreamEvent;

describe('useAiChat thinking text', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const startReply = () => {
    const eventBus = createAiChatEventBus();
    const hook = renderHook(() => useAiChat({ eventBus }));
    const publish = (value: unknown) => act(() => eventBus.publish(event(value)));
    publish({ type: 'message_start', message: { id: 'm1' } });
    publish({ type: 'content_block_start', index: 0, contentBlock: { type: 'thinking', thinking: 'Thinking...' } });
    publish({ type: 'content_block_stop', index: 0 });
    return { hook, publish };
  };

  it('shows the reply’s status while it is the last block', () => {
    const { hook } = startReply();

    expect(hook.result.current.thinkingText).toBe('Thinking...');
  });

  it('hides it while the reply writes, and brings it back once the reply goes silent', () => {
    const { hook, publish } = startReply();
    publish({ type: 'content_block_start', index: 1, contentBlock: { type: 'text', text: 'Here’s what I understood:' } });

    expect(hook.result.current.thinkingText).toBeUndefined();

    act(() => vi.advanceTimersByTime(STREAM_IDLE_MS));

    expect(hook.result.current.thinkingText).toBe('Thinking...');
  });

  it('shows a tool’s status once it is the last block', () => {
    const { hook, publish } = startReply();
    publish({ type: 'content_block_start', index: 1, contentBlock: { type: 'text', text: 'Here’s what I understood:' } });
    publish({ type: 'content_block_start', index: 2, contentBlock: { type: 'thinking', thinking: 'Saving the document...' } });

    expect(hook.result.current.thinkingText).toBe('Saving the document...');
  });
});

