import type { Meta, StoryObj } from '@storybook/react-vite';
import { organizationTerms, organizationTermsHandler, type ScreenParameters } from '@skeleton/storybook-support';
import { WorkspaceTermsNotice } from './workspace-terms-notice';

/**
 * The notice: someone who looks at a workspace that has not accepted the current terms
 * without being one of its members (back-office staff) is told a member must; they keep working, and may
 * dismiss it for themselves. A member, whatever their role, gets the prompt instead.
 */
const meta = {
  title: 'Screens/Workspace/Terms notice',
  component: WorkspaceTermsNotice,
  parameters: {
    screen: { path: 'dashboard', layout: 'bare' } satisfies ScreenParameters,
    msw: [organizationTermsHandler(organizationTerms.dueForNonMember)],
  },
} satisfies Meta<typeof WorkspaceTermsNotice>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
