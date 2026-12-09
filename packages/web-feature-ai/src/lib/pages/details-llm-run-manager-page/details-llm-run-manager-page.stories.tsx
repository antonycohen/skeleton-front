import type { Meta, StoryObj } from '@storybook/react-vite';
import { http } from 'msw';
import { api, json, llmRunDetail, llmRunFailed, mock, type ScreenParameters } from '@skeleton/storybook-support';
import { LlmRunDetailsManagerPage } from './details-llm-run-manager-page';

const screen = (id: string | null): ScreenParameters => ({
  path: '/llm/runs/:runId',
  url: `/llm/runs/${id}`,
  layout: 'bare',
  workspace: false,
});

const meta = {
  title: 'Screens/Back office/AI/LLM runs/Details',
  component: LlmRunDetailsManagerPage,
  parameters: {
    screen: {
      path: '/llm/runs/:runId',
      url: `/llm/runs/${llmRunDetail.id}`,
      layout: 'bare',
      workspace: false,
    } satisfies ScreenParameters,
  },
} satisfies Meta<typeof LlmRunDetailsManagerPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The fallback that answered after the baseline timed out: messages with a tool call, a structured
 * output, a user's 👍 and the connected operator's 👎 (prefilled in the form).
 */
export const Default: Story = {};

/** The timed-out first attempt: the error, no output. */
export const FailedAttempt: Story = { parameters: { screen: screen(llmRunFailed.id) } };

/** Nobody rated it yet: the form starts empty. */
export const Unrated: Story = {
  parameters: {
    msw: [
      http.get(api('/admin/llm/runs/:id'), () => json({ ...llmRunDetail, ratings: [], ratingsUp: 0, ratingsDown: 0 })),
    ],
  },
};

/** The payload was not recorded (or not read back from the storage). */
export const NoPayload: Story = {
  parameters: { msw: [http.get(api('/admin/llm/runs/:id'), () => json({ ...llmRunDetail, payload: null }))] },
};

export const Loading: Story = { parameters: { msw: [mock.loading('/admin/llm/runs/:id')] } };

export const NotFound: Story = { parameters: { msw: [mock.error('/admin/llm/runs/:id', 404)] } };
