import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { CHAT_MESSAGE_MAX_LENGTH } from '@skeleton/core-api-models';
import { AiChatInput } from './ai-chat-input';

const meta = {
  title: 'Patterns/AI/AiChatInput',
  component: AiChatInput,
  parameters: { layout: 'padded' },
  args: { value: '', onValueChange: fn(), onSubmit: fn(), placeholder: 'Reply...' },
  argTypes: { style: { control: 'inline-radio', options: ['large', 'compact'] } },
  // Controlled: the story keeps the value so typing works.
  render: function Render(args) {
    const [value, setValue] = useState(args.value);
    return (
      <div className="mx-auto max-w-3xl">
        <AiChatInput
          {...args}
          value={value}
          onValueChange={(next) => {
            setValue(next);
            args.onValueChange(next);
          }}
        />
      </div>
    );
  },
} satisfies Meta<typeof AiChatInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Filled: Story = { args: { value: 'Draft an onboarding checklist for new members.' } };

export const Compact: Story = { args: { style: 'compact' } };

/** While a reply streams, sending is blocked. */
export const Streaming: Story = { args: { value: 'And for the design team?', isLoading: true } };

export const Disabled: Story = { args: { disabled: true } };

/**
 * Past the chat's limit (a document pasted whole, over the backend's 10,000 characters,
 * `CHAT_MESSAGE_MAX_LENGTH`): the text stays, sending is off, and the line says why (a generic one
 * unless `overLimitHint` gives its own).
 */
export const OverLimit: Story = {
  name: 'Over the limit',
  args: {
    value: 'Our onboarding guide: every new member gets a buddy, a laptop and a first task. '.repeat(130),
    maxMessageLength: CHAT_MESSAGE_MAX_LENGTH,
  },
};

/** Quick asks on what is selected, in a row above the field: one click sends one, as if typed. */
export const WithSuggestions: Story = {
  args: {
    value: '',
    sendMessageContent: fn(),
    suggestions: [
      { label: 'Summarize', message: 'Summarize this document in five bullet points.' },
      { label: 'Translate to French', message: 'Translate this document to French.' },
      { label: 'Find the action items', message: 'List the action items in this document, with their owner.' },
      { label: 'Make it shorter', message: 'Make this document shorter, keeping every decision.' },
    ],
  },
};

/** A short note facing the send button (`hint`): what a message costs, how it is handled. */
export const WithHint: Story = {
  args: {
    hint: <span className="mr-auto body-sm text-muted-foreground">Messages are kept 30 days.</span>,
  },
};

/** `focusKey` changed (a record selected beside the chat): the field takes the focus, a reflection runs over its border. */
export const Focused: Story = {
  args: { focusKey: 'record-1' },
};
