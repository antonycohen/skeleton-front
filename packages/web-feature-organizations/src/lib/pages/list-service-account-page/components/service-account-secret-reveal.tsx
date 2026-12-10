import { useTranslation } from '@skeleton/core-translations';
import {
  SecretField,
  ShownOnceWarning,
} from '../../../components/shown-once-secret';

type ServiceAccountSecretRevealProps = {
  clientId: string;
  clientSecret: string;
};

export const ServiceAccountSecretReveal = ({
  clientId,
  clientSecret,
}: ServiceAccountSecretRevealProps) => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-4">
      <ShownOnceWarning title={t('serviceAccounts.secret.shownOnce')}>
        {t('serviceAccounts.secret.copyNow')}
      </ShownOnceWarning>

      <SecretField
        label={t('serviceAccounts.clientId')}
        value={clientId}
        toastMessage={t('serviceAccounts.clientIdCopied')}
      />
      <SecretField
        label={t('serviceAccounts.clientSecret')}
        value={clientSecret}
        toastMessage={t('serviceAccounts.clientSecretCopied')}
      />
    </div>
  );
};
