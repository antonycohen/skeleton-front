import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn, screen, userEvent } from 'storybook/test';
import { delay, http, HttpResponse } from 'msw';
import { api, workspace, type ScreenParameters } from '@skeleton/storybook-support';
import { DeleteOrganizationModal } from './delete-organization-modal';

/**
 * Scheduling a workspace's deletion: the date, that it stays usable and cancellable until then,
 * the archive to ask support for first, what is deleted, what is kept for legal reasons, the subscription ending.
 */
const meta = {
  title: 'Screens/Settings/Modals/Delete workspace',
  component: DeleteOrganizationModal,
  args: { open: true, onOpenChange: fn(), organization: workspace },
  parameters: {
    screen: { path: 'workspaces' } satisfies ScreenParameters,
  },
} satisfies Meta<typeof DeleteOrganizationModal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Open: Story = {};

/** A deletion already scheduled: its date, where it is cancelled, and nothing to schedule again. */
export const AlreadyScheduled: Story = {
  args: { organization: { ...workspace, deleteAt: new Date(Date.now() + 9 * 86_400_000).toISOString() } },
};

/** Confirmed: the request runs, and the dialog cannot be closed meanwhile. */
export const Scheduling: Story = {
  parameters: {
    msw: [
      http.delete(api('/organizations/:organizationId'), async () => {
        await delay('infinite');
        return HttpResponse.json({});
      }),
    ],
  },
  play: async () => {
    await userEvent.type(await screen.findByLabelText(/type "delete" to confirm/i), 'DELETE');
    await userEvent.click(await screen.findByRole('button', { name: /schedule deletion/i }));
  },
};
