import type { Meta, StoryObj } from '@storybook/react-vite';
import { mock, type ScreenParameters } from '@skeleton/storybook-support';
import { EmailsListManagerPage } from './list-emails-manager-page';

const meta = {
  title: 'Screens/Back office/E-mails/List',
  component: EmailsListManagerPage,
  parameters: {
    screen: {
      path: '/emails',
      layout: 'bare',
      workspace: false,
    } satisfies ScreenParameters,
  },
} satisfies Meta<typeof EmailsListManagerPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every category: ten transactional e-mails, one not in Brevo yet and one with nothing to preview. */
export const Default: Story = {};

/** Opened on a category (`?category=security`): its e-mails alone. */
export const Security: Story = {
  parameters: {
    screen: {
      path: '/emails',
      url: '/emails?category=security',
      layout: 'bare',
      workspace: false,
    } satisfies ScreenParameters,
  },
};

export const Loading: Story = {
  parameters: { msw: [mock.loading('/admin/emails')] },
};

export const Empty: Story = {
  parameters: { msw: [mock.body('/admin/emails', [])] },
};

export const Failed: Story = {
  name: 'Error',
  parameters: { msw: [mock.error('/admin/emails', 403)] },
};
