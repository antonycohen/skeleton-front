import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  BACK_OFFICE_ORGANIZATION_ID,
  organizationTerms,
  organizationTermsHandler,
} from '@skeleton/storybook-support';
import { OrganizationTermsCard } from './organization-terms-card';

/**
 * The workspace's terms in the back office: the current versions, whether they are
 * accepted, every acceptance (when, by whom, which versions) and the exemption support sets for a
 * workspace whose contract is signed separately.
 */
const meta = {
  title: 'Screens/Back office/Organizations/Terms acceptance',
  component: OrganizationTermsCard,
  args: { organizationId: BACK_OFFICE_ORGANIZATION_ID, className: 'max-w-4xl' },
  parameters: { layout: 'padded' },
} satisfies Meta<typeof OrganizationTermsCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Accepted, with its history: the latest first, an account erased since reads "Deleted user". */
export const AcceptedWithHistory: Story = {
  parameters: { msw: [organizationTermsHandler(organizationTerms.acceptedWithHistory)] },
};

/** Never accepted: its admins are asked in the app. */
export const NotAccepted: Story = {
  parameters: { msw: [organizationTermsHandler(organizationTerms.notAccepted)] },
};

/** Exempted by support: the prompt is hidden, nothing is recorded as accepted. */
export const Exempted: Story = {
  parameters: { msw: [organizationTermsHandler(organizationTerms.exempted)] },
};

export const Loading: Story = {
  parameters: { msw: [organizationTermsHandler('loading')] },
};
