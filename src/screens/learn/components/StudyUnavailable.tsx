import { EmptyState } from '@/components/EmptyState';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';

export function StudyUnavailable({
  navigate,
  reloadData,
  dataError,
  loadingTitle,
}: Pick<ScreenProps, 'navigate' | 'reloadData' | 'dataError'> & {
  loadingTitle?: string;
}) {
  const { review, common } = useI18n().strings;
  if (loadingTitle)
    return (
      <EmptyState
        loading
        title={loadingTitle}
        description={review.loadingDescription}
      />
    );
  return (
    <EmptyState
      title={dataError ? review.loadErrorTitle : review.noWordsTitle}
      description={dataError || review.noWordsDescription}
      action={dataError ? common.retry : review.scanNewWord}
      onPress={
        dataError
          ? () => reloadData().catch(() => {})
          : () => navigate('camera')
      }
    />
  );
}
