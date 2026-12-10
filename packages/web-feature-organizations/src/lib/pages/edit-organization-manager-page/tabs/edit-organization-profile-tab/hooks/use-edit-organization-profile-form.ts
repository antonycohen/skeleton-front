import { zodResolver } from '@hookform/resolvers/zod';
import {
  ReadOrganization,
  UpdateOrganization,
  updateOrganizationSchema,
} from '@skeleton/core-api-models';
import { useUpdateOrganization } from '@skeleton/core-api';
import { handleApiError, useRecordForm } from '@skeleton/web-form';
import { toast } from 'sonner';
import { useTranslation } from '@skeleton/core-translations';

export const useEditOrganizationProfileForm = (
  organization?: ReadOrganization,
) => {
  const { t } = useTranslation();
  // A refetch (the back office reads again on focus) keeps the fields being edited and refreshes the others.
  const { form, markSaved } = useRecordForm<UpdateOrganization>(
    {
      resolver: zodResolver(updateOrganizationSchema),
      defaultValues: {
        name: '',
        domain: '',
      },
    },
    {
      id: organization?.id,
      values: organization && { name: organization.name ?? '', domain: organization.domain ?? '' },
    },
  );

  const updateOrganization = useUpdateOrganization({
    onSuccess: (_saved, { organizationId }) => {
      markSaved(organizationId);
      toast.success(t('adminOrganizations.profile.updated'));
    },
    onError: (error) => handleApiError(error, form),
  });

  const handleSubmit = form.handleSubmit((data: UpdateOrganization) => {
    if (!organization?.id) return;
    updateOrganization.mutate({
      organizationId: organization.id,
      data,
    });
  });

  return {
    form,
    handleSubmit,
    isUpdating: updateOrganization.isPending,
  };
};
