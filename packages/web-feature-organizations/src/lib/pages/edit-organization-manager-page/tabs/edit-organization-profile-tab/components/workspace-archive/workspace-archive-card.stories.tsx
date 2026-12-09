import type { Meta, StoryObj } from '@storybook/react-vite';
import { screen, userEvent } from 'storybook/test';
import {
  BACK_OFFICE_ORGANIZATION_ID,
  workspaceArchives,
  workspaceArchivesHandler,
} from '@skeleton/storybook-support';
import { WorkspaceArchiveCard } from './workspace-archive-card';

/**
 * The workspace's archive in the back office: staff ask for a zip of the workspace's data for a
 * customer who asked support, follow it while it is prepared, and download it until it expires. The app has no
 * screen for it.
 */
const meta = {
  title: 'Screens/Back office/Organizations/Archive',
  component: WorkspaceArchiveCard,
  args: { organizationId: BACK_OFFICE_ORGANIZATION_ID, className: 'max-w-4xl', deleteAt: null },
  parameters: { layout: 'padded' },
} satisfies Meta<typeof WorkspaceArchiveCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** One archive ready to download, with its size and the date it expires. */
export const Ready: Story = {};

/** No archive asked for yet. */
export const Empty: Story = { parameters: { msw: [...workspaceArchivesHandler([])] } };

/** Being prepared: the step, the parts collected so far; the request button waits. Polled every few seconds. */
export const Running: Story = { parameters: { msw: [...workspaceArchivesHandler([workspaceArchives.running])] } };

/** Failed: why, and the button asks for a new one. */
export const Failed: Story = {
  parameters: { msw: [...workspaceArchivesHandler([workspaceArchives.failed, workspaceArchives.expired])] },
};

/** Running past the latest time the backend can hold it running: stuck, and a new request starts it again. */
export const Stuck: Story = { parameters: { msw: [...workspaceArchivesHandler([workspaceArchives.stuck])] } };

/** Expired: the file is gone; a new archive is to be asked for. */
export const Expired: Story = { parameters: { msw: [...workspaceArchivesHandler([workspaceArchives.expired])] } };

/** "Request an archive" from nothing: the running archive comes back. */
export const Request: Story = {
  parameters: { msw: [...workspaceArchivesHandler([])] },
  play: async () => {
    // The button waits while the list loads: click once the empty state is in
    await screen.findByText(/no archive yet/i);
    await userEvent.click(screen.getByRole('button', { name: /request an archive/i }));
  },
};

/** An environment without archive storage: the request answers 503, and the card says why. */
export const StorageUnavailable: Story = {
  parameters: { msw: [...workspaceArchivesHandler([], 503)] },
  play: async () => {
    await screen.findByText(/no archive yet/i);
    await userEvent.click(screen.getByRole('button', { name: /request an archive/i }));
    await screen.findByText(/no archive storage is configured/i);
  },
};

/** The workspace is scheduled for deletion: the date, and why to produce the archive before it. */
export const PendingDeletion: Story = {
  // Relative to the real clock: the card compares the date with the browser's
  args: { deleteAt: new Date(Date.now() + 9 * 86_400_000).toISOString() },
};

/** The workspace is deleted: no archive can be produced any more, the button says why it waits. */
export const WorkspaceDeleted: Story = {
  args: { deleteAt: new Date(Date.now() - 86_400_000).toISOString(), status: 'deleted' },
};

export const Loading: Story = { parameters: { msw: [...workspaceArchivesHandler('loading')] } };

export const LoadError: Story = { name: 'Error', parameters: { msw: [...workspaceArchivesHandler(500)] } };
