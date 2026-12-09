import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AiChatInput } from './ai-chat-input';

/** Enter sends what the send button would, and nothing while an answer is coming. */
describe('AiChatInput, Enter', () => {
  afterEach(cleanup);

  const renderInput = (props: { value: string; isLoading?: boolean; disabled?: boolean; maxMessageLength?: number }) => {
    const onSubmit = vi.fn();
    render(<AiChatInput value={props.value} onValueChange={() => undefined} onSubmit={onSubmit}
      isLoading={props.isLoading} disabled={props.disabled} maxMessageLength={props.maxMessageLength} />);
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' });
    return onSubmit;
  };

  it('sends the message typed', () => {
    expect(renderInput({ value: 'make it shorter' })).toHaveBeenCalledOnce();
  });

  it('does not send while the answer to the last message is coming', () => {
    expect(renderInput({ value: 'make it shorter', isLoading: true })).not.toHaveBeenCalled();
  });

  it('does not send an empty message', () => {
    expect(renderInput({ value: '   ' })).not.toHaveBeenCalled();
  });

  it('does not send a message over the limit', () => {
    expect(renderInput({ value: 'x'.repeat(11), maxMessageLength: 10 })).not.toHaveBeenCalled();
  });
});

/** Past `maxMessageLength` the text stays, the send button is off and a line says why. */
describe('AiChatInput, message length', () => {
  afterEach(cleanup);

  const renderInput = (props: { value: string; overLimitHint?: string; hint?: string }) =>
    render(
      <AiChatInput
        value={props.value}
        onValueChange={() => undefined}
        onSubmit={() => undefined}
        maxMessageLength={10_000}
        overLimitHint={props.overLimitHint}
        hint={props.hint && <span>{props.hint}</span>}
      />,
    );

  it('says the limit past it, and turns the send button off', () => {
    renderInput({ value: 'x'.repeat(10_001) });

    expect(screen.getByRole('alert').textContent).toBe('Over 10,000 characters: shorten your message to send it.');
    expect(screen.getByRole('button')).toHaveProperty('disabled', true);
  });

  it('says the host’s own line when it gives one', () => {
    renderInput({ value: 'x'.repeat(10_001), overLimitHint: 'Paste the key parts only.' });

    expect(screen.getByRole('alert').textContent).toBe('Paste the key parts only.');
  });

  it('shows the hint below the limit, and the limit’s line in its place past it', () => {
    const { rerender } = renderInput({ value: 'x'.repeat(10_000), hint: 'Messages are kept 30 days.' });

    expect(screen.getByText('Messages are kept 30 days.')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();

    rerender(
      <AiChatInput value={'x'.repeat(10_001)} onValueChange={() => undefined} onSubmit={() => undefined}
        maxMessageLength={10_000} hint={<span>Messages are kept 30 days.</span>} />,
    );

    expect(screen.queryByText('Messages are kept 30 days.')).toBeNull();
    expect(screen.getByRole('alert')).toBeTruthy();
  });
});

/** Quick asks above the field: one click sends one, as if typed; none while an answer is coming. */
describe('AiChatInput, suggestions', () => {
  afterEach(cleanup);

  const suggestions = [{ label: 'Summarize', message: 'Summarize this document.' }];

  it('sends the suggestion’s message on a click', () => {
    const sendMessageContent = vi.fn();
    render(<AiChatInput value="" onValueChange={() => undefined} onSubmit={() => undefined}
      sendMessageContent={sendMessageContent} suggestions={suggestions} />);

    fireEvent.click(screen.getByRole('button', { name: 'Summarize' }));

    expect(sendMessageContent).toHaveBeenCalledWith('Summarize this document.');
  });

  it('turns them off while an answer is coming', () => {
    render(<AiChatInput value="" onValueChange={() => undefined} onSubmit={() => undefined} isLoading
      sendMessageContent={vi.fn()} suggestions={suggestions} />);

    expect(screen.getByRole('button', { name: 'Summarize' })).toHaveProperty('disabled', true);
  });
});
