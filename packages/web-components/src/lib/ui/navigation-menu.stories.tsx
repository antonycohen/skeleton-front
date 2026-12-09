import type { Meta, StoryObj } from '@storybook/react-vite';
import { BarChart3Icon, BookOpenIcon, BracesIcon, CableIcon, CreditCardIcon, ShieldCheckIcon, UsersIcon, ZapIcon } from 'lucide-react';
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuIcon,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from './navigation-menu';

const solutions = [
  { title: 'Teams', description: 'Invite your colleagues and give each one the role they need.', icon: UsersIcon },
  { title: 'Analytics', description: 'Follow what happens in your workspace, day after day.', icon: BarChart3Icon },
  { title: 'Billing', description: 'Plans, invoices and quotas in one place.', icon: CreditCardIcon },
  { title: 'Security', description: 'Single sign-on, two-factor authentication and directory sync.', icon: ShieldCheckIcon },
];

const features = [
  { title: 'Automations', description: 'Let the assistant handle the repetitive work for you.', icon: ZapIcon },
  { title: 'Knowledge base', description: 'Everything your workspace knows, searchable.', icon: BookOpenIcon },
  { title: 'API', description: 'Drive the product straight from your own stack.', icon: BracesIcon },
  { title: 'Integrations', description: 'Connect the tools you already use.', icon: CableIcon },
];

const resources = [
  { title: 'Blog', description: 'Guides and news from the team.' },
  { title: 'Docs', description: 'How to set up and use the product.' },
  { title: 'Changelog', description: 'What shipped, and when.' },
];

function Column({ title, entries }: { title?: string; entries: { title: string; description: string; icon?: typeof ZapIcon }[] }) {
  return (
    <div className="flex w-96 flex-col">
      {title && <p className="p-3 label-sm leading-none uppercase text-muted-foreground">{title}</p>}
      {entries.map(({ title: entryTitle, description, icon: Icon }) => (
        <NavigationMenuLink key={entryTitle} href="#">
          {Icon && (
            <NavigationMenuIcon>
              <Icon />
            </NavigationMenuIcon>
          )}
          <span className="flex flex-col">
            <span className="label-lg text-foreground">{entryTitle}</span>
            <span className="body text-muted-foreground">{description}</span>
          </span>
        </NavigationMenuLink>
      ))}
    </div>
  );
}

const meta = {
  title: 'Components/UI/NavigationMenu',
  component: NavigationMenu,
  parameters: { layout: 'padded' },
  args: { viewport: false, defaultValue: 'product' },
  render: (args) => (
    <div className="h-[460px]">
      <NavigationMenu {...args}>
        <NavigationMenuList>
          <NavigationMenuItem value="product">
            <NavigationMenuTrigger>Product</NavigationMenuTrigger>
            <NavigationMenuContent className="flex gap-2">
              <Column title="Solutions" entries={solutions} />
              <Column title="Features" entries={features} />
            </NavigationMenuContent>
          </NavigationMenuItem>
          <NavigationMenuItem value="resources">
            <NavigationMenuTrigger>Resources</NavigationMenuTrigger>
            <NavigationMenuContent>
              <Column entries={resources} />
            </NavigationMenuContent>
          </NavigationMenuItem>
          <NavigationMenuItem>
            <NavigationMenuLink href="#" className={navigationMenuTriggerStyle()}>
              Pricing
            </NavigationMenuLink>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
    </div>
  ),
} satisfies Meta<typeof NavigationMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Each dropdown in its own panel under its item (a marketing site's navbar). Product starts open. */
export const Default: Story = {};

/** One shared panel that resizes and slides between the items. */
export const SharedViewport: Story = { args: { viewport: true } };
