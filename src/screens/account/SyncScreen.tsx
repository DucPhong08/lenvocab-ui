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
  const dateLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  if (!user)
    return (
      <EmptyState
        title={strings.offline.guestTitle}
        description={strings.offline.guestDescription}
        action={strings.offline.backHome}
        onPress={() => navigate('home')}
      />
    );
  const retry = () =>
    syncReviews().catch(cause =>
      Alert.alert(strings.offline.syncErrorTitle, errorMessage(cause)),
    );
  const discard = (id: string) =>
    Alert.alert(strings.offline.discardTitle, strings.offline.discardMessage, [
      { text: strings.common.cancel, style: 'cancel' },
      {
        text: strings.offline.discard,
        style: 'destructive',
        onPress: () => {
          discardReview(id).catch(cause =>
            Alert.alert(strings.offline.discardErrorTitle, errorMessage(cause)),
          );
        },
      },
    ]);
  return (
    <>
      <TopBar
        title={strings.offline.title}
        onBack={() => (goBack ? goBack() : navigate('profile'))}
      />
      <View style={styles.summary}>
        <Text style={styles.title}>{strings.offline.cached(cachedCount)}</Text>
        <Text style={styles.body}>
          {savedAt
            ? strings.offline.savedAtLabel(
                new Date(savedAt).toLocaleString(dateLocale),
              )
            : strings.offline.empty}
        </Text>
        <Text style={styles.body}>{strings.offline.scope}</Text>
      </View>
      {!!storageError && <Text style={styles.error}>{storageError}</Text>}
      {!!syncError && (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {syncError}
        </Text>
      )}
      <PrimaryButton
        label={syncingReviews ? strings.offline.syncing : strings.offline.retry}
        disabled={syncingReviews}
        onPress={retry}
      />
      <Text style={styles.note}>{strings.offline.schedule}</Text>
      <Text style={styles.title}>
        {reviewQueue.length
          ? strings.offline.pending(reviewQueue.length)
          : strings.offline.saved}
      </Text>
      {reviewQueue.map(item => (
        <View key={item.reviewId} style={styles.attempt}>
          <Text style={styles.word}>
            {item.term ?? strings.offline.reviewedWordFallback}
          </Text>
          <Text style={styles.body}>
            {new Date(item.createdAt).toLocaleString(dateLocale)} ·{' '}
            {strings.offline.memoryRating(item.quality)}
          </Text>
          {!!item.error && <Text style={styles.error}>{item.error}</Text>}
          <PrimaryButton
            label={strings.offline.discard}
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
