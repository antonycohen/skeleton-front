import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { IntentPromptsCard } from './intent-prompts-card';
import { intentPrompts } from '../intent-version-diff';

const previous = {
  system_prompts: { 'summary/system': 'You summarize documents.\nNever invent a figure.' },
  user_prompts: { 'summary/user': 'Document: {document}' },
};
const current = {
  system_prompts: { 'summary/system': 'You summarize documents.\nNever invent a number.' },
  user_prompts: { 'summary/user': 'Document: {document}' },
};

const block = (id: string) => screen.getByRole('region', { name: new RegExp(id) });

describe('IntentPromptsCard', () => {
  it('shows every prompt in full, with no mode switch when there is no version to compare with', () => {
    render(<IntentPromptsCard prompts={intentPrompts(current)} mode="text" onModeChange={vi.fn()} />);

    expect(within(block('summary/system')).getByText(/Never invent a number\./)).toBeTruthy();
    expect(within(block('summary/user')).getByText('Document: {document}')).toBeTruthy();
    expect(screen.queryByRole('tab')).toBeNull();
  });

  it('in text mode, still shows the text of a prompt that changed', () => {
    render(
      <IntentPromptsCard prompts={intentPrompts(current, previous)} mode="text" onModeChange={vi.fn()} previousLabel="v1" />,
    );

    expect(within(block('summary/system')).getByText(/Never invent a number\./)).toBeTruthy();
    expect(within(block('summary/system')).getByText(/Changed · \+1 −1/)).toBeTruthy();
    expect(screen.getByText(/1 of them differs from v1/)).toBeTruthy();
  });

  it('in changes mode, shows the diff of a changed prompt and the text of an unchanged one', () => {
    const { container } = render(
      <IntentPromptsCard prompts={intentPrompts(current, previous)} mode="changes" onModeChange={vi.fn()} previousLabel="v1" />,
    );

    const system = block('summary/system');
    expect(system.querySelector('[data-op="removed"]')?.textContent).toContain('figure');
    expect(system.querySelector('[data-op="added"]')?.textContent).toContain('number');
    expect(within(block('summary/user')).getByText('Document: {document}')).toBeTruthy();
    expect(within(block('summary/user')).getByText('Unchanged')).toBeTruthy();
    expect(container.querySelectorAll('[data-op]').length).toBe(3);
  });

  it('asks for the other mode from its tabs', () => {
    const onModeChange = vi.fn();
    render(
      <IntentPromptsCard prompts={intentPrompts(current, previous)} mode="text" onModeChange={onModeChange} previousLabel="v1" />,
    );

    const tab = screen.getByRole('tab', { name: 'Changes since v1' });
    fireEvent.mouseDown(tab, { button: 0 });
    expect(onModeChange).toHaveBeenCalledWith('changes');
  });

  it('says when a version stores no prompt template', () => {
    render(<IntentPromptsCard prompts={[]} mode="text" onModeChange={vi.fn()} />);
    expect(screen.getByText(/assembled in code at each call/)).toBeTruthy();
  });
});
