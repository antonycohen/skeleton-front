import type { SidebarNavigationProps } from '@skeleton/web-components';

/** A section's items in the back office's sidebar. */
export type NavigationItems = SidebarNavigationProps['items'];

/** On this page, or on a page under it. */
export const isOnPage = (pathname: string, url: string) => pathname === url || pathname.startsWith(`${url}/`);

/**
 * The items as the current page shows them: an item that folds its menus opens on any of their
 * pages (it starts closed otherwise, a reload included), and of its menus only the one the page is
 * under the deepest lights (on `/payment/product-groups`, Plans, not a Billing home at `/payment`).
 */
export function withCurrentPage(items: NavigationItems, pathname: string): NavigationItems {
  return items.map((item) => {
    if (!item.items || item.items.length === 0) return item;
    const current = item.items
      .filter((subItem) => isOnPage(pathname, subItem.url))
      .sort((a, b) => b.url.length - a.url.length)[0];
    return {
      ...item,
      isActive: current !== undefined,
      items: item.items.map((subItem) => ({
        ...subItem,
        isActive: subItem === current,
      })),
    };
  });
}
