import { describe, expect, it } from 'vitest';
import { isOnPage, withCurrentPage, type NavigationItems } from './navigation-items';

const navigation: NavigationItems = [
  {
    title: 'Runs',
    url: '/llm/runs',
    items: [
      { title: 'LLM runs', url: '/llm/runs' },
      { title: 'Agent runs', url: '/llm/agent-runs' },
    ],
  },
  {
    title: 'Billing',
    url: '/payment',
    items: [
      // A section's home, with pages under it.
      { title: 'Overview', url: '/payment' },
      { title: 'Plans', url: '/payment/product-groups' },
    ],
  },
  { title: 'E-mail templates', url: '/emails' },
];

/** The titles of the item's menus that light up. */
const lit = (items: NavigationItems, title: string) =>
  (items.find((item) => item.title === title)?.items ?? []).filter((subItem) => subItem.isActive).map((subItem) => subItem.title);

const open = (items: NavigationItems) => items.filter((item) => item.isActive).map((item) => item.title);

describe('withCurrentPage', () => {
  it('opens the item whose menu the page is under, and lights that menu only', () => {
    const items = withCurrentPage(navigation, '/llm/agent-runs/run-1');
    expect(open(items)).toEqual(['Runs']);
    expect(lit(items, 'Runs')).toEqual(['Agent runs']);
    expect(lit(items, 'Billing')).toEqual([]);
  });

  it('lights the deepest menu when one is under another', () => {
    expect(lit(withCurrentPage(navigation, '/payment/product-groups/pg-1'), 'Billing')).toEqual(['Plans']);
    expect(lit(withCurrentPage(navigation, '/payment'), 'Billing')).toEqual(['Overview']);
  });

  it('leaves everything closed on a page none of its menus is under', () => {
    const items = withCurrentPage(navigation, '/workspaces');
    expect(open(items)).toEqual([]);
    expect(items.flatMap((item) => item.items ?? []).some((subItem) => subItem.isActive)).toBe(false);
  });

  it('keeps an item without menus as it is', () => {
    const templates = navigation.find((item) => item.title === 'E-mail templates');
    expect(withCurrentPage(navigation, '/emails').find((item) => item.title === 'E-mail templates')).toBe(templates);
  });
});

describe('isOnPage', () => {
  it('is the page or a page under it, not a page whose path only starts the same', () => {
    expect(isOnPage('/emails', '/emails')).toBe(true);
    expect(isOnPage('/emails/welcome', '/emails')).toBe(true);
    expect(isOnPage('/emails-archive', '/emails')).toBe(false);
  });
});
