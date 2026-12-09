import type { Meta, StoryObj } from '@storybook/react-vite';
import { llmIntentVersions, mock, type ScreenParameters } from '@skeleton/storybook-support';
import { LlmIntentVersionDetailsManagerPage } from './details-llm-intent-version-manager-page';

const meta = {
  title: 'Screens/Back office/AI/Intent versions/Details',
  component: LlmIntentVersionDetailsManagerPage,
  parameters: {
    screen: {
      path: '/llm/intents/:intentVersionId',
      url: `/llm/intents/${llmIntentVersions[0].id}`,
      layout: 'bare',
      workspace: false,
    } satisfies ScreenParameters,
  },
} satisfies Meta<typeof LlmIntentVersionDetailsManagerPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A structured intent with a baseline and one fallback, compared with its previous version (v3). */
export const Default: Story = {};

/** The prompts shown as their changes since v3: a reworded rule, an added one, the rest folded. */
export const PromptChanges: Story = {
  parameters: {
    screen: { ...meta.parameters.screen, url: `/llm/intents/${llmIntentVersions[0].id}?prompts=changes` },
  },
};

/** The first version of an intent: nothing to compare with, the prompts still shown. */
export const FirstVersion: Story = {
  parameters: {
    screen: {
      ...meta.parameters.screen,
      url: `/llm/intents/${llmIntentVersions.find((version) => version.version === 1)?.id}`,
    },
  },
};

export const Loading: Story = { parameters: { msw: [mock.loading('/admin/llm/intents/:id')] } };

export const NotFound: Story = { parameters: { msw: [mock.error('/admin/llm/intents/:id', 404)] } };
