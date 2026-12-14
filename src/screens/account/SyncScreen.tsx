import { Alert, Text, View } from 'react-native';
import { EmptyState } from '@/components/EmptyState';
import { PrimaryButton } from '@/components/PrimaryButton';
import { TopBar } from '@/components/TopBar';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { errorMessage } from '@/utils/errorMessage';
import { createStyles } from '@/theme/styles';

export function SyncScreen({
  navigate,
  goBack,
  user,
  cachedCount,
  savedAt,
  reviewQueue,
  syncingReviews,
  syncError,
  storageError,
  syncReviews,
  discardReview,
}: ScreenProps) {
  const { styles } = useStyles();
  const { strings, locale } = useI18n();
  const { offline } = strings;
  const dateLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  if (!user)
    return (
      <EmptyState
        title={offline.guestTitle}
        description={offline.guestDescription}
        action={offline.backHome}
        onPress={() => navigate('home')}
      />
    );
  const status = reviewQueue.length
    ? offline.pending(reviewQueue.length)
    : syncError || storageError || syncingReviews
    ? null
    : offline.saved;
  const retry = () =>
    syncReviews().catch(cause =>
      Alert.alert(offline.syncErrorTitle, errorMessage(cause)),
    );
  const discard = (id: string) =>
    Alert.alert(offline.discardTitle, offline.discardMessage, [
      { text: strings.common.cancel, style: 'cancel' },
      {
        text: offline.discard,
        style: 'destructive',
        onPress: () => {
          discardReview(id).catch(cause =>
            Alert.alert(offline.discardErrorTitle, errorMessage(cause)),
          );
        },
      },
    ]);
  return (
    <>
      <TopBar
        title={offline.title}
        onBack={goBack ?? (() => navigate('profile'))}
      />
      <View style={styles.summary}>
        <Text style={styles.title}>{offline.cached(cachedCount)}</Text>
        <Text style={styles.body}>
          {savedAt
            ? offline.savedAtLabel(new Date(savedAt).toLocaleString(dateLocale))
            : offline.empty}
        </Text>
        <Text style={styles.body}>{offline.scope}</Text>
      </View>
      {!!storageError && <Text style={styles.error}>{storageError}</Text>}
      {!!syncError && (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {syncError}
        </Text>
      )}
      {status && (
        <Text accessibilityLiveRegion="polite" style={styles.title}>
          {status}
        </Text>
      )}
      <PrimaryButton
        label={
          syncingReviews
            ? offline.syncing
            : reviewQueue.length || syncError || storageError
            ? offline.retry
            : offline.refresh
        }
        disabled={syncingReviews}
        onPress={retry}
      />
      {!!reviewQueue.length && (
        <Text style={styles.note}>{offline.schedule}</Text>
      )}
      {reviewQueue.map(item => (
        <View key={item.reviewId} style={styles.attempt}>
          <Text style={styles.word}>
            {item.term ?? offline.reviewedWordFallback}
          </Text>
          <Text style={styles.body}>
            {new Date(item.createdAt).toLocaleString(dateLocale)} ·{' '}
            {offline.memoryRating(item.quality)}
          </Text>
          {!!item.error && <Text style={styles.error}>{item.error}</Text>}
          <PrimaryButton
            label={offline.discard}
            variant="secondary"
            disabled={syncingReviews}
            onPress={() => discard(item.reviewId)}
          />
        </View>
      ))}
    </>
  );
}
const useStyles = createStyles(({ colors, font }) => ({
  summary: {
    backgroundColor: colors.primaryTint,
    borderRadius: 20,
    padding: 18,
    gap: 12,
    marginBottom: 16,
  },
  title: { ...font.title, color: colors.text, marginBottom: 10 },
  body: { ...font.body, color: colors.text },
  note: { ...font.note, color: colors.muted, marginVertical: 16 },
  word: { ...font.label, color: colors.text },
  error: { ...font.description, color: colors.error, marginVertical: 10 },
  attempt: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: 16,
    padding: 16,
    gap: 10,
    marginTop: 12,
  },
}));
