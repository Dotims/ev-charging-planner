import { useTranslation } from 'react-i18next';
import { ApiError } from '../api/client';

export function useErrorText() {
  const { t } = useTranslation();
  return (error: unknown, values: Record<string, unknown> = {}) => {
    const code = error instanceof ApiError ? error.code : 'UNKNOWN';
    return t(`errors.${code}`, { ...values, defaultValue: t('errors.UNKNOWN') });
  };
}
