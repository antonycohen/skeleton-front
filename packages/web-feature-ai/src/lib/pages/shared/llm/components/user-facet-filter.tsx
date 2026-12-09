import { useMemo, useState } from 'react';
import { useGetUserById, useGetUsers } from '@skeleton/core-api';
import { userDisplayName } from '@skeleton/core-api-models';
import { useTranslation } from '@skeleton/core-translations';
import { SingleFacetFilter } from '@skeleton/web-components';
import { useDebouncedValue } from './use-debounced-value';

type UserFacetFilterProps = {
  value: string | undefined;
  onChange: (userId: string | undefined) => void;
};

/** Picks one user by searching them (the back-office user search, `term`). */
export function UserFacetFilter({ value, onChange }: UserFacetFilterProps) {
  const { t } = useTranslation();
  // The user's name, else address; "Deleted user" for an account erased since.
  const deletedUser = t('common.deletedUser');
  const [term, setTerm] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const debouncedTerm = useDebouncedValue(term);

  const { data, isFetching } = useGetUsers({
    offset: 0,
    limit: 20,
    fields: { id: null, email: null, firstName: null, lastName: null },
    filters: debouncedTerm ? { term: debouncedTerm } : undefined,
  }, { enabled: isOpen });

  const { data: selected } = useGetUserById(
    { id: value ?? '', fields: { id: null, email: null, firstName: null, lastName: null } },
    { enabled: !!value },
  );

  const options = useMemo(
    () =>
      (data?.data ?? [])
        .filter((user) => user.id)
        .map((user) => ({
          value: user.id as string,
          label: userDisplayName(user, deletedUser),
          hint: user.email ?? undefined,
        })),
    [data?.data, deletedUser],
  );

  return (
    <SingleFacetFilter
      title={t('adminLlm.filters.user')}
      value={value}
      options={options}
      onChange={onChange}
      onSearchChange={setTerm}
      onOpenChange={setIsOpen}
      selectedLabel={selected ? userDisplayName(selected, deletedUser) : null}
      isLoading={isFetching}
      searchPlaceholder={t('adminLlm.filters.searchUsers')}
    />
  );
}
