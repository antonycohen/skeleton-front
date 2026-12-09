import type { Meta, StoryObj } from '@storybook/react-vite';
import { EntityRef } from './entity-ref';

const meta = {
  title: 'Components/Custom/EntityRef',
  component: EntityRef,
  parameters: { layout: 'centered' },
  args: { kind: 'workspace', id: '1aff8101-8725-4dab-b32a-dedf6cf7b75d', name: 'Acme' },
} satisfies Meta<typeof EntityRef>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Named: the name links to the record; its id shows on hover. */
export const Named: Story = {};

/** No name (not read, or the record is gone): the short id, a link all the same, and a copy button. */
export const IdOnly: Story = { args: { name: null } };

/** A kind with no back-office page (a job): the short id and the copy button only. */
export const NoPage: Story = { args: { kind: 'job', name: null } };
