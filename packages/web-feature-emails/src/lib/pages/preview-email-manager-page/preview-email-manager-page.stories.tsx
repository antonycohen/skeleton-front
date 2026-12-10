import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  ADMIN_BREVO_UNREACHABLE_EMAIL_TEMPLATE_NAME,
  ADMIN_EMAIL_TEMPLATE_NAME,
  ADMIN_NOTHING_TO_SHOW_EMAIL_TEMPLATE_NAME,
  ADMIN_REPOSITORY_EMAIL_TEMPLATE_NAME,
  mock,
  type ScreenParameters,
} from '@skeleton/storybook-support';
import { EmailPreviewManagerPage } from './preview-email-manager-page';

const screen = (templateName: string): ScreenParameters => ({
  path: '/emails/:templateName',
  url: `/emails/${templateName}`,
  layout: 'bare',
  workspace: false,
});

const meta = {
  title: 'Screens/Back office/E-mails/Preview',
  component: EmailPreviewManagerPage,
  parameters: { screen: screen(ADMIN_EMAIL_TEMPLATE_NAME) },
} satisfies Meta<typeof EmailPreviewManagerPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The password reset, from Brevo, with its sample values. */
export const Default: Story = {};

/** Not in Brevo yet: the repository's source, its subject unknown. */
export const RepositorySource: Story = {
  parameters: { screen: screen(ADMIN_REPOSITORY_EMAIL_TEMPLATE_NAME) },
};

/** In Brevo, but Brevo could not be read: the repository's source, with the reason. */
export const BrevoUnreachable: Story = {
  parameters: { screen: screen(ADMIN_BREVO_UNREACHABLE_EMAIL_TEMPLATE_NAME) },
};

/** Neither in Brevo nor in the repository: the note, and nothing to show in place of the e-mail. */
export const NothingToShow: Story = {
  parameters: { screen: screen(ADMIN_NOTHING_TO_SHOW_EMAIL_TEMPLATE_NAME) },
};

export const Loading: Story = {
  parameters: { msw: [mock.loading('/admin/emails/:templateName/preview')] },
};

export const NotFound: Story = {
  parameters: { screen: screen('no-such-email') },
};
