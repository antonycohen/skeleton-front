import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import {
  mock,
  organizationTerms,
  OTHER_WORKSPACE_ID,
  WORKSPACE_ID,
  type ScreenParameters,
} from '@skeleton/storybook-support';
import { TermsAcceptanceModal } from './terms-acceptance-modal';

/**
 * The terms prompt: a member of the workspace (admin, editor or viewer) accepts the current Terms of Service, DPA
 * and Privacy Policy for the workspace before going on. It cannot be closed; signing out and switching workspace are
 * the ways out. The versions and pages are the API's.
 */
const meta = {
  title: 'Screens/Workspace/Terms prompt',
  component: TermsAcceptanceModal,
  args: {
    organizationId: WORKSPACE_ID,
    organizationName: 'Acme',
    terms: organizationTerms.due,
    otherWorkspaces: [{ id: OTHER_WORKSPACE_ID, name: 'Globex' }],
  },
  parameters: {
    screen: { path: 'dashboard' } satisfies ScreenParameters,
  },
} satisfies Meta<typeof TermsAcceptanceModal>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Waiting for the member: the documents, the box, the ways out. */
export const Default: Story = {};

/** Ticked and sent: while the acceptance is saved, every way out is held. */
export const Saving: Story = {
  parameters: { msw: [mock.loading('/organizations/:organizationId/terms-acceptance', 'post')] },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    // The box waits while the documents are being read (here the story's first read; in the app, the gate's)
    const box = await body.findByRole('checkbox');
    await waitFor(() => expect(box).toBeEnabled());
    await userEvent.click(box);
    await userEvent.click(body.getByRole('button', { name: 'Accept' }));
    await expect(await body.findByRole('button', { name: 'Sign out' })).toBeDisabled();
  },
};

/** A person with this workspace only: no switch, signing out remains. */
export const OnlyWorkspace: Story = { args: { otherWorkspaces: [] } };
