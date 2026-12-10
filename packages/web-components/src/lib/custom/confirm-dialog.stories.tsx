import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { ConfirmDialog } from './confirm-dialog';

const meta = {
  title: 'Components/Custom/ConfirmDialog',
  component: ConfirmDialog,
  parameters: { layout: 'centered' },
  args: {
    open: true,
    onOpenChange: fn(),
    onConfirm: fn(),
    title: 'Pause the import of contacts-2026-11.csv?',
    description: 'Its chunks stop being processed. Resume continues with the chunks left.',
    confirmLabel: 'Pause import',
  },
} satisfies Meta<typeof ConfirmDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** What cannot be undone: a red confirm button, and a cancel that says what it keeps. */
export const Destructive: Story = {
  args: {
    title: 'Cancel the import of contacts-2026-11.csv?',
    description:
      'It stops for good: the rows staged so far are dropped and it cannot be resumed. To import this file again, start a new import.',
    confirmLabel: 'Cancel import',
    cancelLabel: 'Keep it',
    destructive: true,
  },
};

/** Extra content under the description: an old → new comparison. */
export const WithDetails: Story = {
  args: {
    title: 'Change the monthly price of the Pro plan?',
    description: 'From 19.00 € to 22.00 € per month.',
    confirmLabel: 'Change the price',
    children: (
      <p className="body text-muted-foreground">
        It applies to the subscriptions started from now on; current subscribers keep their price.
      </p>
    ),
  },
};
