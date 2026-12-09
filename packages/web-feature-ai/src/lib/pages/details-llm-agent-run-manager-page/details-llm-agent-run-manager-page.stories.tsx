import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { llmAgentRunDetail, llmAgentRunTimeline, mock, type ScreenParameters } from '@skeleton/storybook-support';
import { LlmAgentRunDetailsManagerPage } from './details-llm-agent-run-manager-page';

const meta = {
  title: 'Screens/Back office/AI/Agent runs/Details',
  component: LlmAgentRunDetailsManagerPage,
  parameters: {
    screen: {
      path: '/llm/agent-runs/:agentRunId',
      url: `/llm/agent-runs/${llmAgentRunDetail.id}`,
      layout: 'bare',
      workspace: false,
    } satisfies ScreenParameters,
  },
} satisfies Meta<typeof LlmAgentRunDetailsManagerPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** An agent run of three steps (the last one failed), its LLM runs grouped per step. */
export const Default: Story = {};

const timelineScreen: ScreenParameters = {
  path: '/llm/agent-runs/:agentRunId',
  url: `/llm/agent-runs/${llmAgentRunTimeline.id}`,
  layout: 'bare',
  workspace: false,
};

/**
 * The timeline of a research report: five steps in parallel after fetching the sources, a failed
 * attempt (red) followed by its fallback, a step that ran twice (#2).
 */
export const Timeline: Story = { parameters: { screen: timelineScreen } };

/** A step selected with the keyboard: ↓ from the run input, its calls and output under the timeline. */
export const TimelineStepSelected: Story = {
  parameters: { screen: timelineScreen },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const listbox = await canvas.findByRole('listbox', { name: /step executions/ });
    await userEvent.click(within(listbox).getByRole('option', { name: /Run input/ }));
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await expect(within(listbox).getByRole('option', { selected: true })).toHaveTextContent('summarize_overview');
    await expect(await canvas.findByRole('list', { name: 'LLM calls of the step' })).toBeInTheDocument();
  },
};

export const Loading: Story = { parameters: { msw: [mock.loading('/admin/llm/agent-runs/:id')] } };

export const NotFound: Story = { parameters: { msw: [mock.error('/admin/llm/agent-runs/:id', 404)] } };
