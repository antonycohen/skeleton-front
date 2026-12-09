import {Fragment} from 'react';
import {
  Breadcrumb,
  BreadcrumbItem as BreadcrumbItemComponent,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@skeleton/web-components';
import {cn} from '@skeleton/core-utils';
import { Link } from 'react-router-dom';

export type BreadcrumbItemConfig = {
  label: string;
  to?: string;
};

/**
 * The back office's crumbs of a record a workspace owns, rooted in the entity tree whatever list led
 * there: Home › Workspaces › the workspace › its tab listing that kind of record (Members…). The
 * record's own crumbs follow. A workspace not read yet shows as "…". `labels` are the first two
 * crumbs, translated by the caller.
 */
export function workspaceRootedCrumbs(
  workspace: { id?: string | null; name?: string | null } | null | undefined,
  section: { label: string; tab: string },
  labels: { home: string; workspaces: string },
): BreadcrumbItemConfig[] {
  const base = workspace?.id ? `/workspaces/${workspace.id}` : '/workspaces';
  return [
    { label: labels.home, to: '/' },
    { label: labels.workspaces, to: '/workspaces' },
    { label: workspace?.name ?? '…', to: base },
    { label: section.label, to: workspace?.id ? `${base}/${section.tab}` : base },
  ];
}

/**
 * The navbar breadcrumb: the root is the current section, the last item is
 * the page. On mobile only the last item shows.
 */
export function useBreadcrumb(items: BreadcrumbItemConfig[], endWithSeparator = false) {
  if (items.length === 0) return null;

  return (
    <Breadcrumb className="min-w-0 px-2">
      <BreadcrumbList className="flex-nowrap gap-1.5 body sm:gap-1.5">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <Fragment key={index}>
              <BreadcrumbItemComponent className={cn('min-w-0', !isLast && 'hidden md:inline-flex')}>
                {isLast && !item.to ? (
                  <BreadcrumbPage className="truncate label">{item.label}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link className="truncate" to={item.to || '#'}>{item.label}</Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItemComponent>
              {(!isLast || endWithSeparator) && (
                <BreadcrumbSeparator className="hidden md:block" />
              )}
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
