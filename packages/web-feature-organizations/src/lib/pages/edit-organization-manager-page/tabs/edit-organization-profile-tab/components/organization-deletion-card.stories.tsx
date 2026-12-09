import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  BACK_OFFICE_ORGANIZATION_ID,
  daysAgo,
  daysFromNow,
  workspaceDeletionProcesses,
  workspaceDeletionProcessHandler,
} from '@skeleton/storybook-support';
import { OrganizationDeletionCard } from './organization-deletion-card';

/**
 * The workspace's deletion in the back office: the date asked for (a pending deletion can be
 * cancelled), then the deletion process, each module's part and the step log.
 */
const meta = {
  title: 'Screens/Back office/Organizations/Deletion',
  component: OrganizationDeletionCard,
  args: { organizationId: BACK_OFFICE_ORGANIZATION_ID, className: 'max-w-4xl', deleteAt: null, status: 'active' },
  parameters: { layout: 'padded' },
} satisfies Meta<typeof OrganizationDeletionCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** No deletion asked for (the API answers 404 for the process). */
export const NotRequested: Story = {};

/** Asked for, not due yet: "Cancel deletion" calls it off. */
export const Scheduled: Story = { args: { deleteAt: daysFromNow(9) } };

/** Due: the process runs, module by module. */
export const Running: Story = {
  args: { deleteAt: daysAgo(0), status: 'deleted' },
  parameters: { msw: [workspaceDeletionProcessHandler(workspaceDeletionProcesses.running)] },
};

/** A module failed: its error; the hourly task retries it. */
export const Failed: Story = {
  args: { deleteAt: daysAgo(2), status: 'deleted' },
  parameters: { msw: [workspaceDeletionProcessHandler(workspaceDeletionProcesses.failed)] },
};

/** Purged: what each module deleted. */
export const Purged: Story = {
  args: { deleteAt: daysAgo(5), status: 'deleted' },
  parameters: { msw: [workspaceDeletionProcessHandler(workspaceDeletionProcesses.finished)] },
};

export const Loading: Story = { parameters: { msw: [workspaceDeletionProcessHandler('loading')] } };
