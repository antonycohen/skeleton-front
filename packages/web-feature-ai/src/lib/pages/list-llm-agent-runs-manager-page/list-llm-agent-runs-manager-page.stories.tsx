import type { Meta, StoryObj } from '@storybook/react-vite';
import { mock, type ScreenParameters } from '@skeleton/storybook-support';
import { LlmAgentRunsListManagerPage } from './list-llm-agent-runs-manager-page';

const meta = {
  title: 'Screens/Back office/AI/Agent runs/List',
  component: LlmAgentRunsListManagerPage,
  parameters: {
    screen: { path: '/llm/agent-runs', layout: 'bare', workspace: false } satisfies ScreenParameters,
  },
} satisfies Meta<typeof LlmAgentRunsListManagerPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** The failed runs of one agent. */
export const Filtered: Story = {
  parameters: {
    screen: {
      path: '/llm/agent-runs',
      url: '/llm/agent-runs?agent=research_report&status=failed',
      layout: 'bare',
      workspace: false,
    } satisfies ScreenParameters,
  },
};

export const Loading: Story = { parameters: { msw: [mock.loading('/admin/llm/agent-runs')] } };

export const Empty: Story = { parameters: { msw: [mock.empty('/admin/llm/agent-runs')] } };

export const Failed: Story = { name: 'Error', parameters: { msw: [mock.error('/admin/llm/agent-runs')] } };
