import {useState} from 'react';
import {useForm} from 'react-hook-form';
import {useNavigate} from 'react-router-dom';
import {ReadUser, UpdateUserInfo, updateUserInfoSchema,} from '@skeleton/core-api-models';
import {zodResolver} from '@hookform/resolvers/zod';
import {useDeleteUser, useUpdateUser} from "@skeleton/core-api";
import {handleApiError} from "@skeleton/web-form";
import {toast} from "sonner";
import {useTranslation} from "@skeleton/core-translations";
import {expectedDeletionDate} from '../../../../shared/account-deletion-copy';

export const useAccountProfileForm = (user?: ReadUser) => {
  const {t} = useTranslation();
  const navigate = useNavigate();
  // The date the API answered: the deletion is scheduled and every session of the account ended
  const [scheduledDeleteAt, setScheduledDeleteAt] = useState<string | null>(null);

  const form = useForm<UpdateUserInfo>({
    resolver: zodResolver(updateUserInfoSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      profileImage: null,
    },
    values: user
      ? {
        firstName: user.firstName ?? '',
        lastName: user.lastName ?? '',
        profileImage: user.profileImage
      }
      : undefined,
  });

  const updateUser = useUpdateUser({
    onSuccess: () => {
      toast.success(t('account.profile.updated'));
    },
    onError: (error) => handleApiError(error, form),
  });

  const deleteUser = useDeleteUser({
    onSuccess: (schedule) => {
      // An API that answers no body (older than the date) still scheduled it: the estimate then
      setScheduledDeleteAt(schedule?.deleteAt ?? expectedDeletionDate().toISOString());
    },
    onError: () => {
      toast.error(t('account.deleteAccount.failed'));
    },
  })

  const handleDeleteAccount = () => {
    if (!user) return;
    deleteUser.mutate({ userId: user.id as string });
  }

  /**
   * The API signed the account out everywhere, this sign-in included: this browser follows (stores
   * cleared, portal session ended). `sessionEnded` (LogoutNavigationState): there is no sign-in left to
   * end on the API, and ending it with the revoked token would report a session the app dropped.
   */
  const signOutAfterDeletion = () => {
    navigate('/logout', { state: { sessionEnded: true } });
  };

  const handleSubmit = form.handleSubmit((data: UpdateUserInfo) => {
    if (!user) return;
    updateUser.mutate({
      userId: user.id as string,
      data,
    })
  });

  return {
    form,
    handleSubmit,
    handleDeleteAccount,
    signOutAfterDeletion,
    scheduledDeleteAt,
    isUpdating: updateUser.isPending,
    isDeleting: deleteUser.isPending,
  };
};
