import { useMemo, useState } from 'react';
import { useGetOrganizationById, useGetOrganizations } from '@skeleton/core-api';
import { useTranslation } from '@skeleton/core-translations';
import { SingleFacetFilter } from '@skeleton/web-components';
import { useDebouncedValue } from './use-debounced-value';

type OrganizationFacetFilterProps = {
  value: string | undefined;
  onChange: (organizationId: string | undefined) => void;
  title?: string;
};

/** Picks one workspace by searching them (the back-office workspace search, `term`). */
export function OrganizationFacetFilter({ value, onChange, title }: OrganizationFacetFilterProps) {
  const { t } = useTranslation();
  const [term, setTerm] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const debouncedTerm = useDebouncedValue(term);

  const { data, isFetching } = useGetOrganizations({
    offset: 0,
    limit: 20,
    fields: { id: null, name: null, domain: null },
    filters: debouncedTerm ? { term: debouncedTerm } : undefined,
  }, { enabled: isOpen });

  // The selected workspace's name, for a value that came from the address bar.
  const { data: selected } = useGetOrganizationById(
    { id: value ?? '', fields: { id: null, name: null } },
    { enabled: !!value },
  );

  const options = useMemo(
    () =>
      (data?.data ?? [])
        .filter((organization) => organization.id)
        .map((organization) => ({
          value: organization.id as string,
          label: organization.name ?? (organization.id as string),
          hint: organization.domain ?? undefined,
        })),
    [data?.data],
  );

  return (
    <SingleFacetFilter
      title={title ?? t('adminLlm.filters.workspace')}
      value={value}
      options={options}
      onChange={onChange}
      onSearchChange={setTerm}
      onOpenChange={setIsOpen}
      selectedLabel={selected?.name}
      isLoading={isFetching}
      searchPlaceholder={t('adminLlm.filters.searchWorkspaces')}
    />
  );
}
