import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { type ApiCollectionResponse, useGetUserOrganizations } from '@skeleton/core-api';
import type { Organization } from '@skeleton/core-api-models';
import { Badge, BadgeStatus } from '@skeleton/web-components';
import {
  Collection,
  CollectionColumnHeader,
  type CollectionColumnDef,
  type UseQueryTable,
} from '@skeleton/web-collection';
import { useTranslation } from '@skeleton/core-translations';
import { formatDate } from '@skeleton/core-utils';

/** Translation keys of the user's role in a workspace. */
const ROLE_LABEL_KEYS = {
  admin: 'teams.roles.admin',
  editor: 'teams.roles.editor',
  viewer: 'teams.roles.viewer',
} as const;

/**
 * The user's workspaces, each with their role in it. The role (member_role) is read in a query of its
 * own over the same page, sort and search: an API without the field answers 400, and that must not
 * take the workspace list down with it (the role column then shows a dash).
 */
const useUserWorkspacesWithRole: UseQueryTable<Organization, { userId: string }> = (
  params,
  options,
) => {
  const { data: roles } = useGetUserOrganizations(
    { ...params, fields: { id: null, memberRole: null } },
    { retry: false },
  );
  const select = useCallback(
    (response: ApiCollectionResponse<Organization>): ApiCollectionResponse<Organization> => {
      if (!roles) return response;
      const roleById = new Map(roles.data.map((row) => [row.id, row.memberRole ?? null]));
      return {
        ...response,
        data: response.data.map((row) => ({ ...row, memberRole: roleById.get(row.id) ?? null })),
      };
    },
    [roles],
  );
  return useGetUserOrganizations(params, { ...options, select });
};

/**
 * The workspaces a user is an accepted member of, each linking to its back office page, where its
 * quotas are edited, with the user's role in each.
 */
function useUserWorkspacesColumns(): CollectionColumnDef<Organization>[] {
  const { t, intl } = useTranslation();

  return [
    {
      accessorKey: 'name',
      header: ({ column }) => (
        <CollectionColumnHeader
          column={column}
          title={t('adminUsers.detail.workspaces.columns.workspace')}
        />
      ),
      cell: ({ row }) => {
        const label = row.original.name ?? row.original.id;
        return (
          <Link
            to={`/workspaces/${row.original.id}`}
            title={label ?? undefined}
            className="inline-block max-w-64 truncate align-middle body text-foreground underline underline-offset-4"
          >
            {label}
          </Link>
        );
      },
    },
    {
      // The user's role in it (member_role: read from their memberships, this list only).
      id: 'memberRole',
      header: () => <span>{t('adminUsers.detail.workspaces.columns.role')}</span>,
      cell: ({ row }) => {
        const role = row.original.memberRole;
        return role ? (
          <span className="body">{t(ROLE_LABEL_KEYS[role])}</span>
        ) : (
          <span className="text-muted-foreground">-</span>
        );
      },
      enableSorting: false,
    },
    {
      id: 'type',
      header: () => (
        <span>{t('adminUsers.detail.workspaces.columns.type')}</span>
      ),
      cell: ({ row }) => {
        const { type } = row.original;
        const label =
          type === 'business'
            ? t('adminOrganizations.types.business')
            : type === 'individual'
              ? t('adminOrganizations.types.individual')
              : type;
        return <Badge variant="outline">{label ?? '-'}</Badge>;
      },
      enableSorting: false,
    },
    {
      id: 'status',
      header: () => (
        <span>{t('adminUsers.detail.workspaces.columns.status')}</span>
      ),
      cell: ({ row }) => {
        const { status, deleteAt } = row.original;
        if (status === 'deleted')
          return (
            <BadgeStatus variant="red">
              {t('adminUsers.detail.workspaces.status.deleted')}
            </BadgeStatus>
          );
        if (deleteAt)
          return (
            <BadgeStatus variant="red">
              {t('adminUsers.detail.workspaces.status.deletionPending')}
            </BadgeStatus>
          );
        if (status === 'active')
          return (
            <BadgeStatus variant="green">
              {t('adminUsers.detail.workspaces.status.active')}
            </BadgeStatus>
          );
        return <span className="text-muted-foreground">-</span>;
      },
      enableSorting: false,
    },
    {
      accessorKey: 'createdAt',
      header: ({ column }) => (
        <CollectionColumnHeader
          column={column}
          title={t('adminUsers.detail.workspaces.columns.created')}
        />
      ),
      cell: ({ row }) => (
        <span className="body">{formatDate(row.original.createdAt, { locale: intl.locale })}</span>
      ),
    },
  ];
}

export function UserWorkspacesSection({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const columns = useUserWorkspacesColumns();

  return (
    <section
      aria-labelledby="user-workspaces-title"
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-1">
        <h2 id="user-workspaces-title" className="title">
          {t('adminUsers.detail.workspaces.title')}
        </h2>
        <p className="text-muted-foreground body">
          {t('adminUsers.detail.workspaces.description')}
        </p>
      </div>
      <Collection
        columns={columns}
        rowHref={(row) => (row.id ? `/workspaces/${row.id}` : undefined)}
        useQueryFn={useUserWorkspacesWithRole}
        staticParams={{ userId }}
        defaultSorting={[{ id: 'name', desc: false }]}
        filtersConfiguration={{
          textFilter: {
            placeholder: t('adminUsers.detail.workspaces.search'),
            queryParamName: 'term',
          },
        }}
        emptyState={
          <p className="py-12 text-center body text-muted-foreground">
            {t('adminUsers.detail.workspaces.empty')}
          </p>
        }
        queryFields={{
          id: null,
          name: null,
          type: null,
          status: null,
          deleteAt: null,
          createdAt: null,
        }}
      />
    </section>
  );
}
