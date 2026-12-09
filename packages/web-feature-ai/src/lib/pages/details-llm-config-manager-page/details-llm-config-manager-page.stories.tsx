import type { Meta, StoryObj } from '@storybook/react-vite';
import { llmConfig, mock, type ScreenParameters } from '@skeleton/storybook-support';
import { LlmConfigDetailsManagerPage } from './details-llm-config-manager-page';

/** The profiles and intents as they run; a row of the intents table unfolds its schema and prompts. */
const meta = {
  title: 'Screens/Back office/AI/LLM configuration',
  component: LlmConfigDetailsManagerPage,
  parameters: {
    screen: { path: '/llm/config', layout: 'bare', workspace: false } satisfies ScreenParameters,
  },
} satisfies Meta<typeof LlmConfigDetailsManagerPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Loading: Story = { parameters: { msw: [mock.loading('/admin/llm/config')] } };

export const Failed: Story = { name: 'Error', parameters: { msw: [mock.error('/admin/llm/config')] } };

/** An API without an image modality sends no image profiles: their card and default stay hidden. */
export const WithoutImageModality: Story = {
  parameters: {
    msw: [
      mock.body('/admin/llm/config', {
        ...llmConfig,
        defaultImageProfile: undefined,
        imageProfiles: undefined,
        intents: llmConfig.intents?.filter((intent) => intent.modality !== 'image'),
      }),
    ],
  },
};
