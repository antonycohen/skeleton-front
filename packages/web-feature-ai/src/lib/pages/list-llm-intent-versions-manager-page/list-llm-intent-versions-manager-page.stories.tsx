import type { Meta, StoryObj } from '@storybook/react-vite';
import { mock, type ScreenParameters } from '@skeleton/storybook-support';
import { LlmIntentVersionsListManagerPage } from './list-llm-intent-versions-manager-page';

const meta = {
  title: 'Screens/Back office/AI/Intent versions/List',
  component: LlmIntentVersionsListManagerPage,
  parameters: {
    screen: { path: '/llm/intents', layout: 'bare', workspace: false } satisfies ScreenParameters,
  },
} satisfies Meta<typeof LlmIntentVersionsListManagerPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** One intent's history, as the configuration page's "History" link opens it. */
export const OneIntent: Story = {
  parameters: {
    screen: {
      path: '/llm/intents',
      url: '/llm/intents?name=summarize_document',
      layout: 'bare',
      workspace: false,
    } satisfies ScreenParameters,
  },
};

export const Empty: Story = { parameters: { msw: [mock.empty('/admin/llm/intents')] } };
