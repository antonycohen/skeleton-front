import { zodResolver } from '@hookform/resolvers/zod';
import {
  ReadProductGroup,
  UpdateProductGroup,
  updateProductGroupSchema,
} from '@skeleton/core-api-models';
import { useUpdateProductGroup } from '@skeleton/core-api';
import { handleApiError, useRecordForm } from '@skeleton/web-form';
import { toast } from 'sonner';
import { useTranslation } from '@skeleton/core-translations';

export const useEditProductGroupProfileForm = (
  productGroup?: ReadProductGroup,
) => {
  const { t } = useTranslation();
  // A refetch (the back office reads again on focus) keeps the fields being edited and refreshes the others.
  const { form, markSaved } = useRecordForm<UpdateProductGroup>(
    {
      resolver: zodResolver(updateProductGroupSchema),
      defaultValues: {
        name: '',
        description: '',
        active: true,
      },
    },
    {
      id: productGroup?.id,
      values: productGroup && {
        name: productGroup.name ?? '',
        description: productGroup.description ?? '',
        active: productGroup.active ?? true,
      },
    },
  );

  const updateProductGroup = useUpdateProductGroup({
    onSuccess: (_saved, { id }) => {
      markSaved(id);
      toast.success(t('adminPayment.productGroup.profile.updated'));
    },
    onError: (error) => handleApiError(error, form),
  });

  const handleSubmit = form.handleSubmit((data: UpdateProductGroup) => {
    if (!productGroup?.id) return;
    updateProductGroup.mutate({
      id: productGroup.id,
      data,
    });
  });

  return {
    form,
    handleSubmit,
    isUpdating: updateProductGroup.isPending,
  };
};
