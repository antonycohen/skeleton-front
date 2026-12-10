import type { Meta, StoryObj } from '@storybook/react-vite';
import { mock, type ScreenParameters } from '@skeleton/storybook-support';
import { LlmRunsListManagerPage } from './list-llm-runs-manager-page';

/** Every recorded LLM call attempt; the filters live in the address bar. */
const meta = {
  title: 'Screens/Back office/AI/LLM runs/List',
  component: LlmRunsListManagerPage,
  parameters: {
    screen: { path: '/llm/runs', layout: 'bare', workspace: false } satisfies ScreenParameters,
  },
} satisfies Meta<typeof LlmRunsListManagerPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Opened from a link: the failed runs of one intent. */
export const Filtered: Story = {
  parameters: {
    screen: {
      path: '/llm/runs',
      url: '/llm/runs?intent=extract_value_and_messaging&status=failed',
      layout: 'bare',
      workspace: false,
    } satisfies ScreenParameters,
  },
};

/** The runs with no workspace (shared data, gaps in the context). */
export const NoWorkspace: Story = {
  parameters: {
    screen: { path: '/llm/runs', url: '/llm/runs?noWorkspace=1', layout: 'bare', workspace: false } satisfies ScreenParameters,
  },
};

export const Loading: Story = { parameters: { msw: [mock.loading('/admin/llm/runs')] } };

export const Empty: Story = { parameters: { msw: [mock.empty('/admin/llm/runs')] } };

export const Failed: Story = { name: 'Error', parameters: { msw: [mock.error('/admin/llm/runs')] } };
